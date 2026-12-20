(() => {
    'use strict';

    const MAX_ENTRIES = 5;
    const MAX_MESSAGE_LENGTH = 160;
    const entries = [];

    function trim(text) {
        const value = String(text ?? '').replace(/\s+/g, ' ').trim();
        return value.length > MAX_MESSAGE_LENGTH ? `${value.slice(0, MAX_MESSAGE_LENGTH)}…` : value;
    }

    function shortSource(source) {
        if (!source) return '';
        try {
            return new URL(source, window.location.href).pathname.split('/').slice(-2).join('/');
        } catch (error) {
            return trim(source);
        }
    }

    function push(entry) {
        entries.push({ time: new Date(), ...entry });
        if (entries.length > MAX_ENTRIES) entries.shift();
    }

    window.addEventListener('error', event => {
        if (event.target && event.target !== window) {
            const target = event.target.src || event.target.href || event.target.tagName;
            push({ message: `No se pudo cargar un recurso: ${shortSource(target)}` });
            return;
        }
        const place = event.filename ? ` (${shortSource(event.filename)}:${event.lineno}:${event.colno})` : '';
        push({ message: `${trim(event.message)}${place}` });
    }, true);

    window.addEventListener('unhandledrejection', event => {
        const reason = event.reason;
        const detail = trim(reason && reason.message ? reason.message : reason);
        push({ message: `Promesa rechazada: ${detail.charAt(0).toUpperCase()}${detail.slice(1)}` });
    });

    function recent() {
        return entries.map(entry => ({ time: entry.time, message: entry.message }));
    }

    ServiceProgram.errorLog = Object.freeze({ recent });
})();
// Created by: @xorodev (CipherCoreDev). 2026