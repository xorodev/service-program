(() => {
    'use strict';

    const DISMISSED_KEY = 'installPromptDismissedAt';
    const SNOOZE_MS = 8 * 24 * 60 * 60 * 1000;
    const INSTALLED_KEY = 'appInstalled';
    const SHOW_DELAY_MS = 2500;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const STANDALONE_QUERIES = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)', '(display-mode: window-controls-overlay)'];
    const MESSAGE = 'Úsela de forma más sencilla, rápida y eficiente. Se abre desde su pantalla de inicio, funciona en pantalla completa e incluso sin internet.';
    const IOS_MESSAGE = 'Para usarla más fácil y rápido, toque «Compartir» en Safari y elija «Añadir a pantalla de inicio». La abrirá desde su pantalla y funcionará aun sin internet.';

    const INSTALLED_TITLE = '¡La aplicación ya está instalada!';
    const INSTALLED_MESSAGE = 'Por eso no fue posible instalarla de nuevo en este dispositivo. Ábrala desde su pantalla de inicio o desde su lista de aplicaciones. Si desea instalarla de nuevo, desinstálela primero y vuelva a entrar a esta página.';

    let deferredPrompt = null;
    let banner = null;
    let installing = false;

    function isInstalledApp() {
        if (window.navigator.standalone === true) return true;
        return STANDALONE_QUERIES.some(query => window.matchMedia(query).matches);
    }

    function isIosSafari() {
        const agent = window.navigator.userAgent;
        const isIos = /iPhone|iPad|iPod/.test(agent) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
        return isIos && /Safari/.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(agent);
    }

    function isSnoozed() {
        const dismissedAt = ServiceProgram.uiPrefs.read()[DISMISSED_KEY];
        return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < SNOOZE_MS;
    }

    async function detectInstalled() {
        const flagged = ServiceProgram.uiPrefs.read()[INSTALLED_KEY] === true;
        if (typeof window.navigator.getInstalledRelatedApps !== 'function') return flagged;
        try {
            const installed = (await window.navigator.getInstalledRelatedApps()).length > 0;
            ServiceProgram.uiPrefs.set(INSTALLED_KEY, installed || flagged);
            return installed || flagged;
        } catch (error) {
            return flagged;
        }
    }

    function createIcon(markup) {
        const icon = document.createElementNS(SVG_NS, 'svg');
        icon.setAttribute('class', 'icon w-4 h-4');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = markup;
        return icon;
    }

    function createButton(className, label, onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        button.textContent = label;
        button.addEventListener('click', onClick);
        return button;
    }

    function hide() {
        if (!banner) return;
        const element = banner;
        banner = null;
        element.classList.remove('is-visible');
        const remove = () => element.remove();
        element.addEventListener('transitionend', remove, { once: true });
        window.setTimeout(remove, 500);
    }

    function snooze() {
        ServiceProgram.uiPrefs.set(DISMISSED_KEY, Date.now());
        hide();
    }

    async function install() {
        const promptEvent = deferredPrompt;
        if (!promptEvent || installing) return;
        installing = true;
        const installed = await detectInstalled();
        installing = false;
        deferredPrompt = null;
        hide();
        if (installed) {
            show('installed');
            return;
        }
        try {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice?.outcome !== 'accepted') ServiceProgram.uiPrefs.set(DISMISSED_KEY, Date.now());
        } catch (error) {
            ServiceProgram.uiPrefs.set(DISMISSED_KEY, Date.now());
        }
    }

    function build(mode) {
        const manual = mode === 'manual';
        const installed = mode === 'installed';
        const element = document.createElement('aside');
        element.className = 'install-banner';
        element.setAttribute('role', 'region');
        element.setAttribute('aria-labelledby', 'install-banner-title');
        element.dataset.noSwipe = '';
        element.dataset.mode = mode;

        const badge = document.createElement('span');
        badge.className = 'install-banner-badge';
        badge.append(createIcon(installed ? '<path d="M5 12.5l4.5 4.5L19 7.5"></path>' : '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"></path><path d="M5 19h14"></path>'));

        const copy = document.createElement('div');
        copy.className = 'install-banner-copy';
        const title = document.createElement('strong');
        title.id = 'install-banner-title';
        title.className = 'install-banner-title';
        title.textContent = installed ? INSTALLED_TITLE : '¡Instale la aplicación en su dispositivo!';
        const text = document.createElement('p');
        text.className = 'install-banner-text';
        text.textContent = installed ? INSTALLED_MESSAGE : manual ? IOS_MESSAGE : MESSAGE;
        copy.append(title, text);

        const actions = document.createElement('div');
        actions.className = 'install-banner-actions';
        if (!manual && !installed) actions.append(createButton('install-banner-primary', '¡Instalar!', event => ServiceProgram.pending.run(event.currentTarget, install)));
        actions.append(createButton('install-banner-secondary', manual || installed ? '¡Entendido!' : 'Ahora no', installed ? hide : snooze));

        element.append(badge, copy, actions);
        return element;
    }

    function canShow(mode) {
        if (banner || isInstalledApp()) return false;
        return mode === 'installed' || !isSnoozed();
    }

    function show(mode) {
        if (!canShow(mode)) return;
        banner = build(mode);
        document.body.append(banner);
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => banner?.classList.add('is-visible')));
    }

    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        deferredPrompt = event;
        ServiceProgram.uiPrefs.set(INSTALLED_KEY, false);
        if (banner?.dataset.mode === 'installed') hide();
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        ServiceProgram.uiPrefs.set(INSTALLED_KEY, true);
        hide();
    });

    function init() {
        if (isInstalledApp()) {
            ServiceProgram.uiPrefs.set(INSTALLED_KEY, true);
            return;
        }
        ServiceProgram.loader.onReveal(() => {
            window.setTimeout(() => {
                if (deferredPrompt) show('prompt');
                else if (isIosSafari()) show('manual');
            }, SHOW_DELAY_MS);
        });
        window.addEventListener('beforeinstallprompt', () => {
            if (document.documentElement.classList.contains('is-loading')) return;
            window.setTimeout(() => show('prompt'), SHOW_DELAY_MS);
        });
    }

    ServiceProgram.installPrompt = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026