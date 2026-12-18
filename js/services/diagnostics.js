(() => {
    'use strict';

    const STORAGE_KEY = 'service-program:diag-v1';
    const FORMAT_VERSION = 1;
    const MAX_EVENTS = 150;
    const MAX_TEXT_LENGTH = 180;
    const SAVE_DELAY_MS = 1200;
    const REPEAT_WINDOW_MS = 800;
    const INTERACTIVE_SELECTOR = 'button, [role="tab"], [data-theme], summary, a, input, select, textarea, label';
    const CONSOLE_METHODS = ['error', 'warn'];
    const DATA_KEYS = ['theme', 'syncTab', 'syncAction', 'view', 'tab'];

    let events = load();
    let saveTimer = null;
    let logging = false;

    function load() {
        try {
            const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
            if (saved && saved.v === FORMAT_VERSION && Array.isArray(saved.events)) return saved.events.slice(-MAX_EVENTS);
        } catch (error) {
            return [];
        }
        return [];
    }

    function trim(value) {
        const text = String(value ?? '').replace(/\s+/g, ' ').trim();
        return text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH)}…` : text;
    }

    function save() {
        saveTimer = null;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: FORMAT_VERSION, events }));
        } catch (error) {
            events = events.slice(Math.ceil(events.length / 2));
        }
    }

    function scheduleSave() {
        if (saveTimer === null) saveTimer = window.setTimeout(save, SAVE_DELAY_MS);
    }

    function log(kind, detail) {
        const text = trim(detail);
        const last = events[events.length - 1];
        const now = Date.now();
        if (last && last.k === kind && last.d === text && now - last.t < REPEAT_WINDOW_MS) return;
        events.push({ t: now, k: kind, d: text });
        if (events.length > MAX_EVENTS) events.shift();
        scheduleSave();
    }

    function read() {
        return { version: FORMAT_VERSION, events: events.map(entry => ({ ...entry })) };
    }

    function clear() {
        events = [];
        window.clearTimeout(saveTimer);
        saveTimer = null;
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            return;
        }
    }

    function shortSource(source) {
        if (!source) return '';
        try {
            return new URL(source, window.location.href).pathname.split('/').slice(-2).join('/');
        } catch (error) {
            return trim(source);
        }
    }

    function describeTarget(element) {
        const control = element.closest(INTERACTIVE_SELECTOR);
        if (!control) return '';
        if (control.id) return `#${control.id}`;
        for (const key of DATA_KEYS) {
            if (control.dataset[key]) return `${control.tagName.toLowerCase()}[${key}=${trim(control.dataset[key])}]`;
        }
        const firstClass = control.classList[0];
        return firstClass ? `${control.tagName.toLowerCase()}.${firstClass}` : control.tagName.toLowerCase();
    }

    function describeArgument(argument) {
        if (argument instanceof Error) return argument.message;
        if (typeof argument === 'string' || typeof argument === 'number' || typeof argument === 'boolean') return String(argument);
        return typeof argument;
    }

    function patchConsole() {
        CONSOLE_METHODS.forEach(method => {
            const original = window.console[method];
            if (typeof original !== 'function') return;
            window.console[method] = function patched(...args) {
                if (!logging) {
                    logging = true;
                    try {
                        log(`console.${method}`, args.slice(0, 2).map(describeArgument).join(' '));
                    } finally {
                        logging = false;
                    }
                }
                return original.apply(this, args);
            };
        });
    }

    function recordNavigationTiming() {
        const [entry] = performance.getEntriesByType('navigation');
        if (!entry) return;
        log('perf', `dom ${Math.round(entry.domContentLoadedEventEnd)} ms, load ${Math.round(entry.loadEventEnd)} ms`);
    }

    function recordSession() {
        const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        log('session', `inicio · ${standalone ? 'app instalada' : 'navegador'} · ${window.navigator.onLine ? 'en línea' : 'sin conexión'}`);
    }

    window.addEventListener('error', event => {
        if (event.target && event.target !== window) {
            log('resource', `No se pudo cargar: ${shortSource(event.target.src || event.target.href || event.target.tagName)}`);
            return;
        }
        const place = event.filename ? ` (${shortSource(event.filename)}:${event.lineno}:${event.colno})` : '';
        log('error', `${trim(event.message)}${place}`);
    }, true);

    window.addEventListener('unhandledrejection', event => {
        const reason = event.reason;
        log('rejection', reason && reason.message ? reason.message : reason);
    });

    window.addEventListener('securitypolicyviolation', event => {
        log('error', `Política de seguridad: ${event.violatedDirective}`);
    });

    document.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const target = describeTarget(event.target);
        if (target) log('action', `clic ${target}`);
    }, true);

    document.addEventListener('change', event => {
        if (!(event.target instanceof Element)) return;
        const target = describeTarget(event.target);
        if (target) log('action', `cambio ${target}`);
    }, true);

    window.addEventListener('online', () => log('state', 'Conexión recuperada'));
    window.addEventListener('offline', () => log('state', 'Sin conexión'));
    window.addEventListener('appinstalled', () => log('state', 'Aplicación instalada'));
    document.addEventListener('visibilitychange', () => {
        log('state', document.visibilityState === 'hidden' ? 'Página en segundo plano' : 'Página visible');
        if (document.visibilityState === 'hidden') {
            window.clearTimeout(saveTimer);
            save();
        }
    });
    window.addEventListener('pagehide', () => {
        window.clearTimeout(saveTimer);
        save();
    });
    window.addEventListener('load', () => window.setTimeout(recordNavigationTiming, 0));

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', () => log('state', 'Service worker actualizado'));
    }

    patchConsole();
    recordSession();

    ServiceProgram.diagnostics = Object.freeze({ STORAGE_KEY, log, read, clear });
})();
// Created by: @xorodev (CipherCoreDev). 2026