(() => {
    'use strict';

    const MAX_FONT_PX = 24;
    const MIN_SINGLE_LINE_FONT_PX = 17;
    const MIN_WRAPPED_FONT_PX = 15;
    const MAX_WRAPPED_FONT_PX = 22;
    const FIT_MARGIN = 0.98;
    const WRAPPED_MARGIN = 0.9;
    const PROBE_FONT_PX = 100;
    const WRAPPED_LINE_HEIGHT = '1.25';
    const MANAGED_PROPERTIES = ['font-size', 'white-space', 'text-wrap', 'overflow-wrap', 'line-height'];

    const widthCache = new Map();

    function measureEm(title, text) {
        const style = getComputedStyle(title);
        const fontSize = parseFloat(style.fontSize) || MAX_FONT_PX;
        const spacing = style.letterSpacing === 'normal' ? 0 : parseFloat(style.letterSpacing) || 0;
        const spacingEm = spacing / fontSize;
        const paddingEm = (parseFloat(style.paddingLeft) || 0) / fontSize;
        const key = `${text}|${style.fontStyle}|${style.fontWeight}|${style.fontFamily}|${spacingEm.toFixed(4)}|${paddingEm.toFixed(4)}`;
        if (widthCache.has(key)) return widthCache.get(key);
        const probe = document.createElement('span');
        probe.setAttribute('aria-hidden', 'true');
        probe.style.cssText = [
            'position:fixed',
            'left:-10000px',
            'top:0',
            'white-space:nowrap',
            'text-transform:uppercase',
            `font-style:${style.fontStyle}`,
            `font-weight:${style.fontWeight}`,
            `font-family:${style.fontFamily}`,
            `font-size:${PROBE_FONT_PX}px`,
            `letter-spacing:${spacingEm * PROBE_FONT_PX}px`,
            `padding-left:${paddingEm * PROBE_FONT_PX}px`
        ].join(';');
        probe.textContent = text;
        document.body.appendChild(probe);
        const width = probe.getBoundingClientRect().width / PROBE_FONT_PX;
        probe.remove();
        if (widthCache.size > 200) widthCache.clear();
        widthCache.set(key, width);
        return width;
    }

    function clearManaged(title) {
        MANAGED_PROPERTIES.forEach(property => title.style.removeProperty(property));
    }

    function availableWidth(card) {
        const style = getComputedStyle(card);
        return card.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
    }

    function fit(card) {
        const title = card.querySelector('#theme-title');
        if (!title) return;
        const text = title.textContent.trim();
        clearManaged(title);
        title.dataset.fit = 'full';
        const available = availableWidth(card);
        if (!text || available <= 0) return;
        const emWidth = measureEm(title, text);
        if (emWidth <= 0) return;
        const single = (available * FIT_MARGIN) / emWidth;
        if (single >= MAX_FONT_PX) return;
        if (single >= MIN_SINGLE_LINE_FONT_PX) {
            title.style.setProperty('font-size', `${Math.floor(single * 10) / 10}px`);
            title.dataset.fit = 'shrunk';
            return;
        }
        const wrapped = Math.min(MAX_WRAPPED_FONT_PX, Math.max(MIN_WRAPPED_FONT_PX, Math.floor((2 * available * WRAPPED_MARGIN) / emWidth)));
        title.style.setProperty('font-size', `${wrapped}px`);
        title.style.setProperty('white-space', 'normal');
        title.style.setProperty('text-wrap', 'balance');
        title.style.setProperty('overflow-wrap', 'anywhere');
        title.style.setProperty('line-height', WRAPPED_LINE_HEIGHT);
        title.dataset.fit = 'wrapped';
    }

    function init(card) {
        let frame = null;
        let lastWidth = card.clientWidth;
        const schedule = () => {
            if (frame !== null) return;
            frame = window.requestAnimationFrame(() => {
                frame = null;
                fit(card);
            });
        };
        if ('ResizeObserver' in window) {
            new ResizeObserver(() => {
                if (card.clientWidth === lastWidth) return;
                lastWidth = card.clientWidth;
                schedule();
            }).observe(card);
        } else {
            window.addEventListener('resize', schedule);
        }
        if (document.fonts) {
            document.fonts.addEventListener('loadingdone', schedule);
            document.fonts.ready.then(schedule);
        }
        fit(card);
        return schedule;
    }

    ServiceProgram.titleFit = Object.freeze({ init, fit });
})();
// Created by: @xorodev (CipherCoreDev). 2026