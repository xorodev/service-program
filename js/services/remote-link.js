(() => {
    'use strict';

    const ICE_SERVERS = Object.freeze([{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }]);
    const CHANNEL_LABEL = 'service-program-remote';
    const OFFER_PREFIX = 'SPR1.';
    const ANSWER_PREFIX = 'SPR2.';
    const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const PASSKEY_LENGTH = 8;
    const SECRET_LENGTH = 16;
    const KEY_GROUP_LENGTH = 4;
    const SALT_BYTES = 16;
    const IV_BYTES = 12;
    const KDF_ITERATIONS = 310000;
    const CODE_TTL_MS = 15 * 60 * 1000;
    const GATHER_TIMEOUT_MS = 4000;
    const REQUEST_TIMEOUT_MS = 30000;
    const CHUNK_BYTES = 15000;
    const HEADER_BYTES = 9;
    const COMPRESS_MIN_BYTES = 512;
    const MAX_MESSAGE_BYTES = 25 * 1024 * 1024;
    const BUFFER_HIGH_BYTES = 1024 * 1024;
    const BUFFER_LOW_BYTES = 256 * 1024;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    function randomBytes(length) {
        return window.crypto.getRandomValues(new Uint8Array(length));
    }

    function generateKey(length) {
        return Array.from(randomBytes(length), byte => KEY_ALPHABET[byte & 31]).join('');
    }

    function normalizeKey(text) {
        return String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    }

    function formatKey(text) {
        return normalizeKey(text).replace(new RegExp(`(.{${KEY_GROUP_LENGTH}})(?=.)`, 'g'), '$1-');
    }

    function isOfferCode(code) {
        if (!/^SPR1\.[A-Za-z0-9_-]+$/.test(code)) return false;
        try {
            return fromBase64Url(code.slice(OFFER_PREFIX.length)).length > SALT_BYTES + IV_BYTES + 16;
        } catch (error) {
            return false;
        }
    }

    function findOfferCode(text) {
        const source = String(text || '');
        const start = source.indexOf(OFFER_PREFIX);
        if (start < 0) return null;
        const tail = source.slice(start);
        const parts = tail.split(/\s+/).filter(Boolean);
        for (let count = parts.length; count > 0; count -= 1) {
            const candidate = parts.slice(0, count).join('');
            if (isOfferCode(candidate)) return candidate;
        }
        return null;
    }

    function findKey(text, length) {
        const source = String(text || '');
        const group = `[${KEY_ALPHABET}]{${KEY_GROUP_LENGTH}}`;
        const spaced = new RegExp(`(?<![A-Z0-9-])${group}(?:-${group}){${length / KEY_GROUP_LENGTH - 1}}(?![A-Z0-9]|-[A-Z0-9])`, 'i');
        const plain = new RegExp(`(?<![A-Z0-9])[${KEY_ALPHABET}]{${length}}(?![A-Z0-9])`, 'i');
        const found = source.match(spaced) || source.match(plain);
        return found ? normalizeKey(found[0]) : null;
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

    function concat(...parts) {
        const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
        let offset = 0;
        parts.forEach(part => {
            result.set(part, offset);
            offset += part.length;
        });
        return result;
    }

    async function transform(bytes, stream) {
        const piped = new Blob([bytes]).stream().pipeThrough(stream);
        return new Uint8Array(await new Response(piped).arrayBuffer());
    }

    function gzip(bytes) {
        return transform(bytes, new CompressionStream('gzip'));
    }

    function gunzip(bytes) {
        return transform(bytes, new DecompressionStream('gzip'));
    }

    async function deriveKey(passkey, secret, salt) {
        const material = await window.crypto.subtle.importKey('raw', encoder.encode(`${normalizeKey(passkey)}\u0000${normalizeKey(secret)}`), 'PBKDF2', false, ['deriveKey']);
        return window.crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: KDF_ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    }

    async function sealSignal(prefix, payload, key, salt) {
        const iv = randomBytes(IV_BYTES);
        const plain = await gzip(encoder.encode(JSON.stringify(payload)));
        const encrypted = new Uint8Array(await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(prefix) }, key, plain));
        return `${prefix}${toBase64Url(concat(salt, iv, encrypted))}`;
    }

    async function openSignal(prefix, code, key) {
        const packed = fromBase64Url(code.slice(prefix.length));
        const iv = packed.slice(SALT_BYTES, SALT_BYTES + IV_BYTES);
        const plain = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(prefix) }, key, packed.slice(SALT_BYTES + IV_BYTES));
        return JSON.parse(decoder.decode(await gunzip(new Uint8Array(plain))));
    }

    function readSalt(prefix, code) {
        const text = String(code || '').trim();
        if (!text.startsWith(prefix)) throw new Error('invalid-code');
        const packed = fromBase64Url(text.slice(prefix.length));
        if (packed.length <= SALT_BYTES + IV_BYTES) throw new Error('invalid-code');
        return { text, salt: packed.slice(0, SALT_BYTES) };
    }

    function createConnection() {
        return new RTCPeerConnection({ iceServers: ICE_SERVERS });
    }

    function gatherCandidates(connection) {
        return new Promise(resolve => {
            const finish = () => {
                clearTimeout(timer);
                connection.removeEventListener('icegatheringstatechange', onChange);
                resolve(connection.localDescription.sdp);
            };
            const onChange = () => {
                if (connection.iceGatheringState === 'complete') finish();
            };
            const timer = setTimeout(finish, GATHER_TIMEOUT_MS);
            connection.addEventListener('icegatheringstatechange', onChange);
            onChange();
        });
    }

    function waitForBuffer(dataChannel) {
        if (dataChannel.bufferedAmount <= BUFFER_HIGH_BYTES) return Promise.resolve();
        return new Promise(resolve => {
            dataChannel.bufferedAmountLowThreshold = BUFFER_LOW_BYTES;
            dataChannel.addEventListener('bufferedamountlow', resolve, { once: true });
        });
    }

    function createChannel(dataChannel, onClose) {
        dataChannel.binaryType = 'arraybuffer';
        const pending = new Map();
        const incoming = new Map();
        let handler = null;
        let nextMessage = 1;
        let nextRequest = 1;
        let closed = false;

        async function send(message) {
            const raw = encoder.encode(JSON.stringify(message));
            const compressed = raw.length > COMPRESS_MIN_BYTES;
            const body = compressed ? await gzip(raw) : raw;
            const total = Math.max(1, Math.ceil(body.length / CHUNK_BYTES));
            const id = nextMessage;
            nextMessage = (nextMessage + 1) >>> 0;
            for (let index = 0; index < total; index += 1) {
                const part = body.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES);
                const frame = new Uint8Array(HEADER_BYTES + part.length);
                const view = new DataView(frame.buffer);
                view.setUint8(0, compressed ? 1 : 0);
                view.setUint32(1, id);
                view.setUint16(5, index);
                view.setUint16(7, total);
                frame.set(part, HEADER_BYTES);
                await waitForBuffer(dataChannel);
                dataChannel.send(frame);
            }
        }

        async function answer(message) {
            let reply;
            try {
                if (!handler) throw Object.assign(new Error('pending'), { code: 'pending' });
                reply = { re: message.id, ok: true, result: await handler(message.op, message.args) };
            } catch (error) {
                reply = { re: message.id, ok: false, error: error.code || error.message || 'error' };
            }
            if (!closed) await send(reply).catch(() => {});
        }

        function dispatch(message) {
            if (message.re !== undefined) {
                const entry = pending.get(message.re);
                if (!entry) return;
                pending.delete(message.re);
                clearTimeout(entry.timer);
                if (message.ok) entry.resolve(message.result);
                else entry.reject(Object.assign(new Error(message.error), { code: message.error }));
                return;
            }
            if (message.op) answer(message);
        }

        async function receive(buffer) {
            const frame = new Uint8Array(buffer);
            if (frame.length < HEADER_BYTES) return;
            const view = new DataView(buffer);
            const compressed = view.getUint8(0) === 1;
            const id = view.getUint32(1);
            const index = view.getUint16(5);
            const total = view.getUint16(7);
            if (total * CHUNK_BYTES > MAX_MESSAGE_BYTES) return;
            const entry = incoming.get(id) || { parts: new Array(total), count: 0 };
            incoming.set(id, entry);
            if (!entry.parts[index]) {
                entry.parts[index] = frame.subarray(HEADER_BYTES);
                entry.count += 1;
            }
            if (entry.count < total) return;
            incoming.delete(id);
            const body = concat(...entry.parts);
            dispatch(JSON.parse(decoder.decode(compressed ? await gunzip(body) : body)));
        }

        function shutdown() {
            if (closed) return;
            closed = true;
            pending.forEach(entry => {
                clearTimeout(entry.timer);
                entry.reject(Object.assign(new Error('closed'), { code: 'closed' }));
            });
            pending.clear();
            incoming.clear();
            onClose();
        }

        dataChannel.addEventListener('message', event => {
            receive(event.data).catch(() => {});
        });
        dataChannel.addEventListener('close', shutdown);

        return {
            setHandler(next) {
                handler = next;
            },
            request(op, args, timeoutMs = REQUEST_TIMEOUT_MS) {
                if (closed || dataChannel.readyState !== 'open') return Promise.reject(Object.assign(new Error('closed'), { code: 'closed' }));
                return new Promise((resolve, reject) => {
                    const id = nextRequest;
                    nextRequest += 1;
                    const timer = setTimeout(() => {
                        pending.delete(id);
                        reject(Object.assign(new Error('timeout'), { code: 'timeout' }));
                    }, timeoutMs);
                    pending.set(id, { resolve, reject, timer });
                    send({ id, op, args }).catch(error => {
                        pending.delete(id);
                        clearTimeout(timer);
                        reject(error);
                    });
                });
            },
            close() {
                if (dataChannel.readyState !== 'closed') dataChannel.close();
                shutdown();
            }
        };
    }

    function watchConnection(connection, onLost) {
        connection.addEventListener('connectionstatechange', () => {
            if (['failed', 'disconnected', 'closed'].includes(connection.connectionState)) onLost();
        });
    }

    function createHost({ onOpen, onClose }) {
        let connection = null;
        let channel = null;
        let key = null;
        let expiresAt = 0;
        let finished = false;

        function finish() {
            if (finished) return;
            finished = true;
            onClose();
        }

        function dispose() {
            if (channel) channel.close();
            if (connection) connection.close();
            connection = null;
            channel = null;
            key = null;
            expiresAt = 0;
        }

        return {
            async start({ passkey, secret }) {
                dispose();
                finished = false;
                const current = createConnection();
                connection = current;
                const dataChannel = current.createDataChannel(CHANNEL_LABEL, { ordered: true });
                const salt = randomBytes(SALT_BYTES);
                key = await deriveKey(passkey, secret, salt);
                await current.setLocalDescription(await current.createOffer());
                const sdp = await gatherCandidates(current);
                expiresAt = Date.now() + CODE_TTL_MS;
                dataChannel.addEventListener('open', () => {
                    channel = createChannel(dataChannel, finish);
                    onOpen(channel);
                });
                watchConnection(current, () => {
                    if (connection === current) finish();
                });
                return { code: await sealSignal(OFFER_PREFIX, { sdp, exp: expiresAt }, key, salt), expiresAt };
            },
            async accept(answerCode) {
                if (!connection || !key) throw new Error('not-started');
                if (Date.now() > expiresAt) throw new Error('expired');
                const { text } = readSalt(ANSWER_PREFIX, answerCode);
                const { sdp } = await openSignal(ANSWER_PREFIX, text, key);
                await connection.setRemoteDescription({ type: 'answer', sdp });
            },
            close() {
                dispose();
            }
        };
    }

    function createController({ onOpen, onClose }) {
        let connection = null;
        let channel = null;
        let finished = false;

        function finish() {
            if (finished) return;
            finished = true;
            onClose();
        }

        return {
            async join({ code, passkey, secret }) {
                const { text, salt } = readSalt(OFFER_PREFIX, code);
                const key = await deriveKey(passkey, secret, salt);
                const { sdp, exp } = await openSignal(OFFER_PREFIX, text, key);
                if (Date.now() > exp) throw new Error('expired');
                const current = createConnection();
                connection = current;
                finished = false;
                current.addEventListener('datachannel', event => {
                    event.channel.addEventListener('open', () => {
                        channel = createChannel(event.channel, finish);
                        onOpen(channel);
                    });
                });
                watchConnection(current, () => {
                    if (connection === current) finish();
                });
                await current.setRemoteDescription({ type: 'offer', sdp });
                await current.setLocalDescription(await current.createAnswer());
                return sealSignal(ANSWER_PREFIX, { sdp: await gatherCandidates(current) }, key, salt);
            },
            close() {
                if (channel) channel.close();
                if (connection) connection.close();
                channel = null;
                connection = null;
            }
        };
    }

    ServiceProgram.remoteLink = Object.freeze({
        createHost,
        createController,
        generateKey,
        normalizeKey,
        formatKey,
        isOfferCode,
        findOfferCode,
        findKey,
        PASSKEY_LENGTH,
        SECRET_LENGTH
    });
})();
// Created by: @xorodev (CipherCoreDev). 2026