(() => {
    'use strict';

    const EXPORT_WIDTH_PX = 448;
    const DISMISSED_KEY = 'service-program:preview-notice';
    const MESSAGE = 'Esta vista previa se reduce para que pueda caber en su pantalla, por eso puede verse algo distinta (por ejemplo, con textos en dos líneas o algo diferente). La imagen final siempre se crea en tamaño completo, sin alterar la imagen final.';

    function isDismissed() {
        try {
            return window.localStorage.getItem(DISMISSED_KEY) === '1';
        } catch (error) {
            return false;
        }
    }

    function rememberDismissal() {
        try {
            window.localStorage.setItem(DISMISSED_KEY, '1');
        } catch (error) {
            console.warn('Preview notice preference could not be stored:', error);
        }
    }

    function createNotice(onDismiss) {
        const notice = document.createElement('aside');
        notice.id = 'preview-notice';
        notice.className = 'preview-notice';
        notice.setAttribute('role', 'note');
        notice.hidden = true;

        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icon.setAttribute('class', 'icon preview-notice-icon');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = '<circle cx="12" cy="12" r="9"></circle><path d="M12 11v5M12 8h.01"></path>';

        const text = document.createElement('p');
        text.className = 'preview-notice-text';
        
        const label = document.createElement('strong');
        label.textContent = '*AVISO:';
        text.append(label, ` ${MESSAGE}`);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preview-notice-close';
        button.textContent = '¡Entendido!';
        button.addEventListener('click', onDismiss);

        notice.append(icon, text, button);
        return notice;
    }

    function dismissWithAnimation(notice) {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) {
            notice.remove();
            return;
        }
        notice.style.height = `${notice.offsetHeight}px`;
        void notice.offsetHeight;
        notice.classList.add('is-leaving');
        notice.style.height = '0px';
        notice.addEventListener('transitionend', event => {
            if (event.propertyName === 'height') notice.remove();
        });
        window.setTimeout(() => notice.remove(), 600);
    }

    function init() {
        const card = document.getElementById('program-card');
        if (!card || isDismissed()) return;

        let observer = null;
        const notice = createNotice(() => {
            rememberDismissal();
            if (observer) observer.disconnect();
            dismissWithAnimation(notice);
        });
        card.before(notice);

        const update = () => {
            const width = card.getBoundingClientRect().width;
            notice.hidden = !(width > 0 && width < EXPORT_WIDTH_PX - 0.5);
        };

        if ('ResizeObserver' in window) {
            observer = new ResizeObserver(update);
            observer.observe(card);
        } else {
            window.addEventListener('resize', update);
        }
        update();
    }

    ServiceProgram.previewNotice = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026