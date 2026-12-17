(() => {
    'use strict';

    const EXPORT_WIDTH_PX = 448;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const MESSAGE = 'Esta vista previa se reduce para que pueda caber en su pantalla, por eso puede verse algo distinta (por ejemplo, con textos en dos líneas o algo diferente). La imagen final siempre se crea en tamaño completo, sin alterar la imagen final.';

    function createIcon(className, markup) {
        const icon = document.createElementNS(SVG_NS, 'svg');
        icon.setAttribute('class', className);
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = markup;
        return icon;
    }

    function createNotice() {
        const notice = document.createElement('details');
        notice.id = 'preview-notice';
        notice.className = 'info-note preview-notice';
        notice.hidden = true;

        const summary = document.createElement('summary');
        summary.className = 'info-note-summary';
        const label = document.createElement('span');
        label.className = 'info-note-label';
        label.textContent = 'Más información sobre la vista previa';
        summary.append(
            createIcon('icon w-3.5 h-3.5', '<circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 8h.01"></path>'),
            label,
            createIcon('icon info-note-chevron w-3 h-3', '<path d="M6 9l6 6 6-6"></path>')
        );

        const body = document.createElement('p');
        body.className = 'info-note-body';
        const title = document.createElement('b');
        title.textContent = '*AVISO:';
        body.append(title, ` ${MESSAGE}`);

        notice.append(summary, body);
        return notice;
    }

    function init() {
        const card = document.getElementById('program-card');
        if (!card) return;

        const notice = createNotice();
        card.before(notice);

        const update = () => {
            const width = card.getBoundingClientRect().width;
            const shouldShow = width > 0 && width < EXPORT_WIDTH_PX - 0.5;
            notice.hidden = !shouldShow;
            if (!shouldShow) notice.open = false;
        };

        if ('ResizeObserver' in window) {
            new ResizeObserver(update).observe(card);
        } else {
            window.addEventListener('resize', update);
        }
        update();
    }

    ServiceProgram.previewNotice = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026