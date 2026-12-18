(() => {
    'use strict';

    const PROBE_URL = 'assets/favicon.svg';
    const PROBE_TIMEOUT_MS = 4000;
    const STABLE_CHECKS = 2;
    const STABLE_GAP_MS = 1500;
    const RECOVERY_RETRY_MS = 5000;
    const WATCHDOG_MS = 30000;
    const WATCHDOG_RECHECK_MS = 2000;
    const RESTORED_VISIBLE_MS = 5000;
    const OFFLINE_VISIBLE_MS = 10000;
    const LEAVE_MS = 320;

    const STATES = Object.freeze({
        offline: {
            title: '¡Sin conexión a internet!',
            message: 'Puede seguir editando. Todo se guarda en este dispositivo. Compartir la imagen por WhatsApp y enviar reportes necesitan internet...',
            icon: '<path d="M2 8.8a15 15 0 0 1 4.2-2.6"></path><path d="M10.7 5.1A15 15 0 0 1 22 8.8"></path><path d="M5 12.9a10 10 0 0 1 3.4-2"></path><path d="M14.7 10.6A10 10 0 0 1 19 12.9"></path><path d="M8.5 16.4a5 5 0 0 1 7 0"></path><path d="M12 20h.01"></path><path d="M2 2l20 20"></path>'
        },
        checking: {
            title: 'Verificando la conexión…',
            message: 'Detectamos señal, pero aún comprobamos que sea estable. No necesita hacer nada.',
            icon: '<path d="M21 12a9 9 0 1 1-6.2-8.6"></path>'
        },
        online: {
            title: '¡Conexión restablecida!',
            message: 'Su internet volvió y es estable. Ya puede compartir y enviar reportes con normalidad.',
            icon: '<path d="M2 8.8a15 15 0 0 1 20 0"></path><path d="M5 12.9a10 10 0 0 1 14 0"></path><path d="M8.5 16.4a5 5 0 0 1 7 0"></path><path d="M12 20h.01"></path>'
        }
    });

    const canProbe = window.location.protocol === 'http:' || window.location.protocol === 'https:';

    let banner = null;
    let parts = null;
    let state = 'online';
    let hideTimer = null;
    let recoveryTimer = null;
    let watchdogTimer = null;
    let verifying = false;

    function createBanner() {
        const element = document.createElement('div');
        element.className = 'connection-notice';
        element.setAttribute('role', 'status');
        element.setAttribute('aria-live', 'polite');
        element.hidden = true;
        element.innerHTML = `
            <svg class="icon w-5 h-5 connection-notice-icon" viewBox="0 0 24 24" aria-hidden="true"></svg>
            <div class="connection-notice-text"><strong></strong><span></span></div>
            <button type="button" class="connection-notice-close" aria-label="Cerrar aviso" title="Cerrar aviso">
                <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>
            </button>`;
        return element;
    }

    function hide() {
        window.clearTimeout(hideTimer);
        if (banner.hidden) return;
        banner.classList.remove('is-visible');
        hideTimer = window.setTimeout(() => {
            banner.hidden = true;
        }, LEAVE_MS);
    }

    function show(name, autoHideMs) {
        const { title, message, icon } = STATES[name];
        window.clearTimeout(hideTimer);
        banner.dataset.state = name;
        parts.title.textContent = title;
        parts.message.textContent = message;
        parts.icon.innerHTML = icon;
        banner.hidden = false;
        window.requestAnimationFrame(() => banner.classList.add('is-visible'));
        if (autoHideMs) hideTimer = window.setTimeout(hide, autoHideMs);
    }

    function wait(ms) {
        return new Promise(resolve => window.setTimeout(resolve, ms));
    }

    async function probe() {
        if (!navigator.onLine) return false;
        if (!canProbe) return true;
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
        try {
            const response = await fetch(`${PROBE_URL}?connection-check=${Date.now()}`, {
                method: 'HEAD',
                cache: 'no-store',
                signal: controller.signal
            });
            return response.ok || response.status === 304;
        } catch (error) {
            return false;
        } finally {
            window.clearTimeout(timer);
        }
    }

    async function isStable() {
        for (let attempt = 0; attempt < STABLE_CHECKS; attempt += 1) {
            if (!(await probe())) return false;
            if (attempt < STABLE_CHECKS - 1) await wait(STABLE_GAP_MS);
        }
        return true;
    }

    function goOffline() {
        if (state === 'offline') {
            scheduleRecovery(RECOVERY_RETRY_MS);
            return;
        }
        state = 'offline';
        verifying = false;
        window.clearTimeout(watchdogTimer);
        show('offline', OFFLINE_VISIBLE_MS);
        scheduleRecovery(RECOVERY_RETRY_MS);
    }

    function scheduleRecovery(delay) {
        window.clearTimeout(recoveryTimer);
        recoveryTimer = window.setTimeout(recover, delay);
    }

    async function recover() {
        if (state !== 'offline' || verifying) return;
        if (!(await probe())) {
            scheduleRecovery(RECOVERY_RETRY_MS);
            return;
        }
        verifying = true;
        show('checking');
        const stable = await isStable();
        verifying = false;
        if (state !== 'offline') return;
        if (!stable) {
            show('offline', OFFLINE_VISIBLE_MS);
            scheduleRecovery(RECOVERY_RETRY_MS);
            return;
        }
        state = 'online';
        show('online', RESTORED_VISIBLE_MS);
        scheduleWatchdog();
    }

    function scheduleWatchdog() {
        window.clearTimeout(watchdogTimer);
        watchdogTimer = window.setTimeout(watchdog, WATCHDOG_MS);
    }

    async function watchdog() {
        if (state !== 'online') return;
        if (document.visibilityState === 'visible' && !(await probe())) {
            await wait(WATCHDOG_RECHECK_MS);
            if (!(await probe())) {
                goOffline();
                return;
            }
        }
        scheduleWatchdog();
    }

    function onOffline() {
        goOffline();
    }

    function onOnline() {
        if (state !== 'offline') {
            scheduleWatchdog();
            return;
        }
        window.clearTimeout(recoveryTimer);
        recover();
    }

    function onVisible() {
        if (document.visibilityState !== 'visible') return;
        if (state === 'offline') {
            window.clearTimeout(recoveryTimer);
            recover();
            return;
        }
        window.clearTimeout(watchdogTimer);
        watchdog();
    }

    function init() {
        banner = createBanner();
        parts = {
            icon: banner.querySelector('.connection-notice-icon'),
            title: banner.querySelector('strong'),
            message: banner.querySelector('.connection-notice-text span')
        };
        banner.querySelector('.connection-notice-close').addEventListener('click', hide);
        document.body.append(banner);

        window.addEventListener('offline', onOffline);
        window.addEventListener('online', onOnline);
        document.addEventListener('visibilitychange', onVisible);

        if (!navigator.onLine) {
            goOffline();
        } else {
            scheduleWatchdog();
        }
    }

    ServiceProgram.connectionNotice = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026