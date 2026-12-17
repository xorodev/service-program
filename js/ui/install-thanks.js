(() => {
    'use strict';

    const SHOWN_KEY = 'installThanksShown';
    const PENDING_KEY = 'installThanksPending';
    const SHOW_DELAY_MS = 700;
    const STANDALONE_QUERIES = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)', '(display-mode: window-controls-overlay)'];
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const HIGHLIGHTS = [
        { label: 'Funciona sin conexión.', path: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>' },
        { label: 'Acceso directo en su pantalla.', path: '<rect x="5" y="3" width="14" height="18" rx="3"></rect><path d="M11 18h2"></path>' },
        { label: 'Todo se guarda en su dispositivo.', path: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"></path>' }
    ];

    function isInstalledApp() {
        if (window.navigator.standalone === true) return true;
        return STANDALONE_QUERIES.some(query => window.matchMedia(query).matches);
    }

    function createIcon(markup, className) {
        const icon = document.createElementNS(SVG_NS, 'svg');
        icon.setAttribute('class', className);
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = markup;
        return icon;
    }

    function createText(tag, className, text) {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    function buildDialog() {
        const dialog = document.createElement('dialog');
        dialog.id = 'install-thanks';
        dialog.className = 'install-thanks';
        dialog.dataset.noSwipe = '';
        dialog.setAttribute('aria-labelledby', 'install-thanks-title');
        dialog.setAttribute('aria-describedby', 'install-thanks-text');

        const emblem = document.createElement('div');
        emblem.className = 'install-thanks-emblem';
        emblem.append(createIcon('<path d="M12 3v18M7 8h10"></path>', 'icon install-thanks-cross'));

        const title = createText('h2', 'install-thanks-title', '¡Gracias por instalar la aplicación!');
        title.id = 'install-thanks-title';

        const text = createText('p', 'install-thanks-text', 'Ahora tiene el Programa del Servicio siempre a la mano. Ábralo desde su pantalla de inicio y arme su programa de culto en segundos, aun sin internet. ¡Que Dios bendiga su servicio!');
        text.id = 'install-thanks-text';

        const list = document.createElement('ul');
        list.className = 'install-thanks-list';
        HIGHLIGHTS.forEach(item => {
            const entry = document.createElement('li');
            const badge = document.createElement('span');
            badge.className = 'install-thanks-badge';
            badge.append(createIcon(item.path, 'icon w-3.5 h-3.5'));
            entry.append(badge, createText('span', 'install-thanks-item', item.label));
            list.append(entry);
        });

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'install-thanks-btn';
        button.textContent = '¡Comenzar!';
        button.addEventListener('click', () => dialog.close());

        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
        dialog.addEventListener('close', () => dialog.remove());

        dialog.append(emblem, title, text, list, button);
        return { dialog, button };
    }

    function show() {
        if (document.getElementById('install-thanks')) return;
        const { dialog, button } = buildDialog();
        document.body.append(dialog);
        dialog.showModal();
        button.focus({ preventScroll: true });
    }

    function shouldShow() {
        const prefs = ServiceProgram.uiPrefs.read();
        return prefs[PENDING_KEY] === true || prefs[SHOWN_KEY] !== true;
    }

    function init() {
        window.addEventListener('appinstalled', () => ServiceProgram.uiPrefs.set(PENDING_KEY, true));
        if (!isInstalledApp() || typeof HTMLDialogElement !== 'function' || !shouldShow()) return;
        ServiceProgram.loader.onReveal(() => {
            window.setTimeout(() => {
                if (!shouldShow()) return;
                ServiceProgram.uiPrefs.merge({ [SHOWN_KEY]: true, [PENDING_KEY]: false });
                show();
            }, SHOW_DELAY_MS);
        });
    }

    ServiceProgram.installThanks = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026