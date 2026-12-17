(() => {
    'use strict';

    const DISMISSED_KEY = 'installPromptDismissedAt';
    const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
    const SHOW_DELAY_MS = 2500;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const STANDALONE_QUERIES = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)', '(display-mode: window-controls-overlay)'];
    const MESSAGE = 'Úsela de forma más sencilla, rápida y eficiente. La abre desde su pantalla de inicio, se ve a pantalla completa y funciona aunque no tenga internet.';
    const IOS_MESSAGE = 'Para usarla más fácil y rápido, toque «Compartir» en Safari y elija «Añadir a pantalla de inicio». La abrirá desde su pantalla y funcionará aun sin internet.';

    let deferredPrompt = null;
    let banner = null;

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
        if (!promptEvent) return;
        deferredPrompt = null;
        hide();
        try {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice?.outcome !== 'accepted') ServiceProgram.uiPrefs.set(DISMISSED_KEY, Date.now());
        } catch (error) {
            ServiceProgram.uiPrefs.set(DISMISSED_KEY, Date.now());
        }
    }

    function build(manual) {
        const element = document.createElement('aside');
        element.className = 'install-banner';
        element.setAttribute('role', 'region');
        element.setAttribute('aria-labelledby', 'install-banner-title');
        element.dataset.noSwipe = '';

        const badge = document.createElement('span');
        badge.className = 'install-banner-badge';
        badge.append(createIcon('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"></path><path d="M5 19h14"></path>'));

        const copy = document.createElement('div');
        copy.className = 'install-banner-copy';
        const title = document.createElement('strong');
        title.id = 'install-banner-title';
        title.className = 'install-banner-title';
        title.textContent = '¡Instale la aplicación en su dispositivo!';
        const text = document.createElement('p');
        text.className = 'install-banner-text';
        text.textContent = manual ? IOS_MESSAGE : MESSAGE;
        copy.append(title, text);

        const actions = document.createElement('div');
        actions.className = 'install-banner-actions';
        if (!manual) actions.append(createButton('install-banner-primary', '¡Instalar!', install));
        actions.append(createButton('install-banner-secondary', manual ? '¡Entendido!' : 'Ahora no', snooze));

        element.append(badge, copy, actions);
        return element;
    }

    function canShow() {
        return !banner && !isInstalledApp() && !isSnoozed();
    }

    function show(manual) {
        if (!canShow()) return;
        banner = build(manual);
        document.body.append(banner);
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => banner?.classList.add('is-visible')));
    }

    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        deferredPrompt = event;
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        hide();
    });

    function init() {
        if (isInstalledApp()) return;
        ServiceProgram.loader.onReveal(() => {
            window.setTimeout(() => {
                if (deferredPrompt) show(false);
                else if (isIosSafari()) show(true);
            }, SHOW_DELAY_MS);
        });
        window.addEventListener('beforeinstallprompt', () => {
            if (document.documentElement.classList.contains('is-loading')) return;
            window.setTimeout(() => show(false), SHOW_DELAY_MS);
        });
    }

    ServiceProgram.installPrompt = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026