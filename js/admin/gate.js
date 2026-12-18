(() => {
    'use strict';

    const HASH_MARKER = '#!';
    const HASH_PATTERN = /^#!([A-Za-z0-9_-]{43})$/;
    const PAYLOAD_URL = 'assets/app.dat';
    const IV_BYTES = 12;

    let opening = false;

    function fromBase64Url(text) {
        const standard = text.replace(/-/g, '+').replace(/_/g, '/');
        const padded = standard.padEnd(Math.ceil(standard.length / 4) * 4, '=');
        return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
    }

    function baseAddress() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function backToStart() {
        window.location.replace(baseAddress());
    }

    async function unlock(token) {
        if (!window.crypto || !window.crypto.subtle) throw new Error('Crypto unavailable');
        const key = await window.crypto.subtle.importKey('raw', fromBase64Url(token), 'AES-GCM', false, ['encrypt', 'decrypt']);
        const response = await fetch(PAYLOAD_URL);
        if (!response.ok) throw new Error('Payload unavailable');
        const packed = fromBase64Url((await response.text()).trim());
        const plain = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(0, IV_BYTES) }, key, packed.slice(IV_BYTES));
        const run = new Function('ServiceProgram', 'cryptoKey', new TextDecoder().decode(plain));
        run(ServiceProgram, key);
    }

    function check() {
        if (!window.location.hash.startsWith(HASH_MARKER) || opening) return;
        const match = HASH_PATTERN.exec(window.location.hash);
        window.history.replaceState(null, '', baseAddress());
        if (!match) {
            backToStart();
            return;
        }
        opening = true;
        unlock(match[1])
            .catch(() => {
                ServiceProgram.diagnostics?.log('state', '¡Acceso restringido rechazado!');
                backToStart();
            })
            .finally(() => {
                opening = false;
            });
    }

    window.addEventListener('hashchange', check);
    check();
})();
// Created by: @xorodev (CipherCoreDev). 2026