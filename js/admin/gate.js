(() => {
    'use strict';

    const HASH_MARKER = '#!';
    const HASH_PATTERN = /^#!([A-Za-z0-9_-]{43})$/;
    const PAYLOAD_URL = 'assets/app.dat';
    const SALT_BYTES = 16;
    const IV_BYTES = 12;
    const LINK_CHECK_BYTES = 16;
    const LINK_CHECK_LABEL = 'sp-link-check';
    const NOT_FOUND_PAGE = '404.html';
    const KDF_ITERATIONS = 600000;
    const MAX_ATTEMPTS = 5;
    const RETRY_DELAY_MS = 1500;
    const MAX_PASSWORD_LENGTH = 128;
    const EMPTY_MESSAGE = 'Ingrese la contraseña. ¡No se pueden dejar campos vacíos!';
    const OPENED = 'opened';
    const CANCELLED = 'cancelled';
    const REJECTED = 'rejected';
    const UNKNOWN = 'unknown';
    const STYLE = `
.sp-gate{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:20px;background:#060a13;color:#e2e8f0;font:14px/1.5 Montserrat,system-ui,sans-serif}
.sp-gate *{box-sizing:border-box}
.sp-gate-box{width:100%;max-width:380px;padding:24px 20px;text-align:center;border-radius:16px;background:#0b1220;border:1px solid #1e293b}
.sp-gate h2{margin:0 0 8px;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#e8c766}
.sp-gate p{margin:0 0 14px;color:#94a3b8;font-size:12px}
.sp-gate input{width:100%;padding:11px 12px;border-radius:10px;border:1px solid #334155;background:#060a13;color:#f1f5f9;font:inherit;letter-spacing:.08em;text-align:center}
.sp-gate input:focus-visible,.sp-gate button:focus-visible{outline:2px solid #d4af37;outline-offset:2px}
.sp-gate .sp-gate-status{min-height:18px;margin:8px 0 0;color:#f87171;font-size:12px;font-weight:600}
.sp-gate .sp-gate-status[data-tone=ok]{color:#4ade80}
.sp-gate-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.sp-gate-actions[data-single]{grid-template-columns:1fr}
.sp-gate button{min-height:42px;border-radius:10px;border:1px solid rgba(212,175,55,.45);background:#0f172a;color:#f1f5f9;font:inherit;cursor:pointer}
.sp-gate button[data-primary]{background:#d4af37;border-color:#d4af37;color:#0f172a;font-weight:700}
.sp-gate button[disabled],.sp-gate input[disabled]{opacity:.5;cursor:not-allowed}
.sp-gate .site-credits{position:absolute;left:0;right:0;bottom:0;padding:0 16px 18px}
`;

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

    function showNotFound() {
        window.location.replace(new URL(NOT_FOUND_PAGE, window.location.href).href);
    }

    async function matchesLink(tokenBytes, packed) {
        const label = new TextEncoder().encode(LINK_CHECK_LABEL);
        const input = new Uint8Array(label.length + tokenBytes.length);
        input.set(label);
        input.set(tokenBytes, label.length);
        const expected = new Uint8Array(await window.crypto.subtle.digest('SHA-256', input)).slice(0, LINK_CHECK_BYTES);
        const actual = packed.slice(0, LINK_CHECK_BYTES);
        if (actual.length !== LINK_CHECK_BYTES) return false;
        let difference = 0;
        expected.forEach((byte, index) => {
            difference |= byte ^ actual[index];
        });
        return difference === 0;
    }

    function wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function logRejected() {
        ServiceProgram.diagnostics?.log('state', '¡Acceso restringido rechazado!');
    }

    function createCredits() {
        const credits = document.createElement('footer');
        credits.className = 'site-credits';
        const fill = () => {
            const source = document.querySelector('.site-credits');
            credits.replaceChildren(...(source ? [...source.children].map(line => line.cloneNode(true)) : []));
        };
        fill();
        Promise.resolve(ServiceProgram.lastUpdate?.settled()).then(fill);
        return credits;
    }

    function showOffline() {
        const style = document.createElement('style');
        style.textContent = STYLE;
        const title = document.createElement('h2');
        title.textContent = '¡Sin conexión!';
        const description = document.createElement('p');
        description.textContent = 'Se necesita conexión a internet para abrir el panel de soporte. Conéctese e inténtelo de nuevo...';
        const accept = document.createElement('button');
        accept.type = 'button';
        accept.setAttribute('data-primary', '');
        accept.textContent = 'Entendido';
        const actions = document.createElement('div');
        actions.className = 'sp-gate-actions';
        actions.dataset.single = '';
        actions.append(accept);
        const box = document.createElement('div');
        box.className = 'sp-gate-box';
        box.append(title, description, actions);
        const overlay = document.createElement('div');
        overlay.className = 'sp-gate';
        overlay.setAttribute('role', 'alertdialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Sin conexión');
        overlay.append(box, createCredits());
        document.head.append(style);
        document.body.append(overlay);
        accept.focus();
        return new Promise(resolve => {
            accept.addEventListener('click', () => {
                overlay.remove();
                style.remove();
                resolve();
            });
        });
    }

    function createPrompt() {
        const style = document.createElement('style');
        style.textContent = STYLE;
        const input = document.createElement('input');
        input.type = 'password';
        input.autocomplete = 'new-password';
        input.autocapitalize = 'off';
        input.spellcheck = false;
        input.maxLength = MAX_PASSWORD_LENGTH;
        input.placeholder = 'Ingresar la contraseña...';
        input.setAttribute('autocorrect', 'off');
        input.setAttribute('data-lpignore', 'true');
        input.setAttribute('data-1p-ignore', '');
        input.setAttribute('aria-label', 'Contraseña de acceso');
        const status = document.createElement('p');
        status.className = 'sp-gate-status';
        status.setAttribute('role', 'alert');
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = 'Cancelar';
        const accept = document.createElement('button');
        accept.type = 'button';
        accept.setAttribute('data-primary', '');
        accept.textContent = '¡Acceder!';
        const description = document.createElement('p');
        description.textContent = 'Escriba la contraseña para acceder al panel de soporte.';
        const title = document.createElement('h2');
        title.textContent = 'Acceso restringido';
        const actions = document.createElement('div');
        actions.className = 'sp-gate-actions';
        actions.append(cancel, accept);
        const box = document.createElement('div');
        box.className = 'sp-gate-box';
        box.append(title, description, input, status, actions);
        const overlay = document.createElement('div');
        overlay.className = 'sp-gate';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Acceso restringido');
        overlay.append(box, createCredits());
        document.head.append(style);
        document.body.append(overlay);
        let resolver = null;

        function setBusy(busy, message) {
            input.disabled = busy;
            accept.disabled = busy;
            status.textContent = message || '';
            status.dataset.tone = busy ? 'ok' : 'bad';
        }

        function answer(value) {
            if (!resolver) return;
            const resolve = resolver;
            resolver = null;
            input.value = '';
            setBusy(true, value === null ? '' : 'Verificando contraseña...');
            resolve(value);
        }

        function submit() {
            if (!input.value) {
                status.textContent = EMPTY_MESSAGE;
                input.focus();
                return;
            }
            answer(input.value);
        }

        accept.addEventListener('click', submit);
        cancel.addEventListener('click', () => answer(null));
        input.addEventListener('input', () => {
            if (input.value) status.textContent = '';
        });
        input.addEventListener('keydown', event => {
            if (event.key === 'Enter') submit();
            if (event.key === 'Escape') answer(null);
        });

        return {
            ask(message) {
                setBusy(false, message);
                input.focus();
                return new Promise(resolve => {
                    resolver = resolve;
                });
            },
            close() {
                input.value = '';
                overlay.remove();
                style.remove();
            }
        };
    }

    async function decryptPayload(tokenBytes, password, packed) {
        const subtle = window.crypto.subtle;
        const kdfSalt = new Uint8Array(SALT_BYTES + tokenBytes.length);
        kdfSalt.set(packed.slice(0, SALT_BYTES));
        kdfSalt.set(tokenBytes, SALT_BYTES);
        const material = await subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
        const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: kdfSalt, iterations: KDF_ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        return subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(SALT_BYTES, SALT_BYTES + IV_BYTES) }, key, packed.slice(SALT_BYTES + IV_BYTES));
    }

    async function requestPlain(tokenBytes, packed) {
        const prompt = createPrompt();
        try {
            let message = '';
            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                const password = await prompt.ask(message);
                if (password === null) return null;
                try {
                    return await decryptPayload(tokenBytes, password, packed);
                } catch {
                    if (attempt === MAX_ATTEMPTS) break;
                    await wait(RETRY_DELAY_MS * attempt);
                    message = `¡Contraseña incorrecta! Intentos restantes: ${MAX_ATTEMPTS - attempt}`;
                }
            }
            return false;
        } finally {
            prompt.close();
        }
    }

    async function unlock(token) {
        if (!window.crypto || !window.crypto.subtle) throw new Error('Crypto unavailable');
        const tokenBytes = fromBase64Url(token);
        let response;
        try {
            response = await fetch(PAYLOAD_URL, { cache: 'no-store' });
        } catch {
            await showOffline();
            return CANCELLED;
        }
        if (!response.ok) throw new Error('Payload unavailable');
        const stored = fromBase64Url((await response.text()).trim());
        if (!(await matchesLink(tokenBytes, stored))) return UNKNOWN;
        const packed = stored.slice(LINK_CHECK_BYTES);
        const plain = await requestPlain(tokenBytes, packed);
        if (plain === null) return CANCELLED;
        if (plain === false) return REJECTED;
        const key = await window.crypto.subtle.importKey('raw', tokenBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
        const run = new Function('ServiceProgram', 'cryptoKey', new TextDecoder().decode(plain));
        run(ServiceProgram, key);
        return OPENED;
    }

    function check() {
        if (!window.location.hash.startsWith(HASH_MARKER) || opening) return;
        const match = HASH_PATTERN.exec(window.location.hash);
        window.history.replaceState(null, '', baseAddress());
        if (!match) {
            showNotFound();
            return;
        }
        opening = true;
        unlock(match[1])
            .then(outcome => {
                if (outcome === OPENED) return;
                if (outcome === UNKNOWN) {
                    logRejected();
                    showNotFound();
                    return;
                }
                if (outcome === REJECTED) logRejected();
                backToStart();
            })
            .catch(() => {
                logRejected();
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