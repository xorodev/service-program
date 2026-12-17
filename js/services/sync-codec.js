(() => {
    'use strict';

    const { SYNC, FIELDS } = ServiceProgram.programConfig;
    const { PREFIX, FORMAT_VERSION, MAX_CODE_LENGTH, DATA_FILE_PREFIX } = SYNC;

    const Status = Object.freeze({ OK: 'ok', FOREIGN: 'foreign', DAMAGED: 'damaged', NEWER: 'newer', LOCKED: 'locked' });
    const PACKED_LENGTH = 11;
    const PART_COUNT = 3;
    const FILE_LENGTH = PACKED_LENGTH + 2;
    const KEY_BYTES = 32;
    const IV_BYTES = 12;
    const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
    const FILE_AAD = new TextEncoder().encode(DATA_FILE_PREFIX);
    const BODY_PATTERN = /^[A-Za-z0-9_-]+$/;
    const CHECKSUM_PATTERN = /^[0-9a-z]{1,8}$/;
    const FIELD_INDEX = Object.freeze(Object.fromEntries(FIELDS.map((field, index) => [field.id, index])));
    const encoder = new TextEncoder();
    const decoder = new TextDecoder('utf-8', { fatal: true });

    const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) {
            value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        }
        return value >>> 0;
    });

    function checksum(bytes) {
        let crc = 0xffffffff;
        bytes.forEach(byte => {
            crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
        });
        return ((crc ^ 0xffffffff) >>> 0).toString(36);
    }

    function toBase64Url(bytes) {
        let binary = '';
        bytes.forEach(byte => {
            binary += String.fromCharCode(byte);
        });
        return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function fromBase64Url(text) {
        const standard = text.replace(/-/g, '+').replace(/_/g, '/');
        const padded = standard.padEnd(Math.ceil(standard.length / 4) * 4, '=');
        return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
    }

    function pack(data) {
        return [
            FORMAT_VERSION,
            data.date,
            data.weekday,
            data.theme,
            data.order.map(id => FIELD_INDEX[id]),
            data.title,
            data.logoSize,
            data.logoCustomPx,
            data.borderMode,
            data.borderColor,
            FIELDS.map(field => data.values[field.id])
        ];
    }

    function unpack(packed) {
        if (!Array.isArray(packed) || packed.length !== PACKED_LENGTH) return null;
        const [, date, weekday, theme, orderIndexes, title, logoSize, logoCustomPx, borderMode, borderColor, valueList] = packed;
        if (!Array.isArray(orderIndexes) || !Array.isArray(valueList) || valueList.length !== FIELDS.length) return null;
        const order = orderIndexes.map(index => (Number.isInteger(index) ? FIELDS[index]?.id : undefined));
        if (order.includes(undefined)) return null;
        return {
            date,
            weekday,
            theme,
            order,
            title,
            logoSize,
            logoCustomPx,
            borderMode,
            borderColor,
            values: Object.fromEntries(FIELDS.map((field, index) => [field.id, valueList[index]]))
        };
    }

    function encode(data, key = null) {
        const packed = key === null ? pack(data) : [...pack(data), key];
        const bytes = encoder.encode(JSON.stringify(packed));
        return `${PREFIX}.${toBase64Url(bytes)}.${checksum(bytes)}`;
    }

    function parse(parts) {
        const [, body, expected] = parts;
        if (!BODY_PATTERN.test(body) || !CHECKSUM_PATTERN.test(expected)) return null;
        try {
            const bytes = fromBase64Url(body);
            if (checksum(bytes) !== expected) return null;
            return JSON.parse(decoder.decode(bytes));
        } catch (error) {
            return null;
        }
    }

    function canEncrypt() {
        return Boolean(window.crypto?.subtle);
    }

    function generateKey() {
        return toBase64Url(window.crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
    }

    function importKey(key, usage) {
        return window.crypto.subtle.importKey('raw', fromBase64Url(key), 'AES-GCM', false, [usage]);
    }

    async function encryptFile(data, key) {
        const iv = window.crypto.getRandomValues(new Uint8Array(IV_BYTES));
        const plain = encoder.encode(JSON.stringify([...pack(data), data.logoMode, data.logo]));
        const cipher = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: FILE_AAD }, await importKey(key, 'encrypt'), plain);
        return `${DATA_FILE_PREFIX}\n${toBase64Url(iv)}\n${toBase64Url(new Uint8Array(cipher))}`;
    }

    function fileFingerprint(text) {
        const content = text.trim();
        return `f${content.split(/\r?\n/)[1]}:${content.length}`;
    }

    async function decryptFile(text, key) {
        const parts = typeof text === 'string' ? text.trim().split(/\r?\n/) : [];
        if (parts[0] !== DATA_FILE_PREFIX) return { status: Status.FOREIGN, data: null };
        const [, iv, cipher] = parts;
        if (parts.length !== PART_COUNT || !BODY_PATTERN.test(iv) || !BODY_PATTERN.test(cipher)) return { status: Status.DAMAGED, data: null };
        if (key === null || !canEncrypt()) return { status: Status.LOCKED, data: null };
        let packed = null;
        try {
            const plain = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64Url(iv), additionalData: FILE_AAD }, await importKey(key, 'decrypt'), fromBase64Url(cipher));
            packed = JSON.parse(decoder.decode(plain));
        } catch (error) {
            return { status: Status.LOCKED, data: null };
        }
        if (!Array.isArray(packed)) return { status: Status.DAMAGED, data: null };
        if (packed[0] > FORMAT_VERSION) return { status: Status.NEWER, data: null };
        const data = packed[0] === FORMAT_VERSION && packed.length === FILE_LENGTH ? unpack(packed.slice(0, PACKED_LENGTH)) : null;
        if (data === null) return { status: Status.DAMAGED, data: null };
        return { status: Status.OK, data: { ...data, logoMode: packed[PACKED_LENGTH], logo: packed[PACKED_LENGTH + 1] } };
    }

    function fingerprint(text) {
        const compact = text.replace(/\s+/g, '');
        return `${compact.slice(compact.lastIndexOf('.') + 1)}:${compact.length}`;
    }

    function decode(text) {
        const compact = typeof text === 'string' ? text.replace(/\s+/g, '') : '';
        if (!compact.startsWith(`${PREFIX}.`)) return { status: Status.FOREIGN, data: null };
        const parts = compact.split('.');
        if (compact.length > MAX_CODE_LENGTH || parts.length !== PART_COUNT) return { status: Status.DAMAGED, data: null };
        const packed = parse(parts);
        if (!Array.isArray(packed)) return { status: Status.DAMAGED, data: null };
        if (packed[0] > FORMAT_VERSION) return { status: Status.NEWER, data: null, key: null };
        const hasKey = packed.length === PACKED_LENGTH + 1;
        if (hasKey && !KEY_PATTERN.test(packed[PACKED_LENGTH])) return { status: Status.DAMAGED, data: null, key: null };
        const key = hasKey ? packed[PACKED_LENGTH] : null;
        const data = packed[0] === FORMAT_VERSION && (hasKey || packed.length === PACKED_LENGTH) ? unpack(packed.slice(0, PACKED_LENGTH)) : null;
        return data === null ? { status: Status.DAMAGED, data: null, key: null } : { status: Status.OK, data, key };
    }

    ServiceProgram.syncCodec = Object.freeze({ Status, canEncrypt, generateKey, encode, decode, encryptFile, decryptFile, fingerprint, fileFingerprint });
})();
// Created by: @xorodev (CipherCoreDev). 2026