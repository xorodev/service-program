(() => {
    'use strict';

    const { SYNC, FIELDS } = ServiceProgram.programConfig;
    const { PREFIX, FORMAT_VERSION, MAX_CODE_LENGTH } = SYNC;

    const Status = Object.freeze({ OK: 'ok', FOREIGN: 'foreign', DAMAGED: 'damaged', NEWER: 'newer' });
    const PACKED_LENGTH = 11;
    const PART_COUNT = 3;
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

    function encode(data) {
        const bytes = encoder.encode(JSON.stringify(pack(data)));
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
        if (packed[0] > FORMAT_VERSION) return { status: Status.NEWER, data: null };
        const data = packed[0] === FORMAT_VERSION ? unpack(packed) : null;
        return data === null ? { status: Status.DAMAGED, data: null } : { status: Status.OK, data };
    }

    ServiceProgram.syncCodec = Object.freeze({ Status, encode, decode, fingerprint });
})();
// Created by: @xorodev (CipherCoreDev). 2026