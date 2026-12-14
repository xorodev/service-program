(() => {
    'use strict';

    const HASHES = Object.freeze({ edit: '#/edit', preview: '#/preview' });
    const LEGACY_PREVIEW_HASH = '#/vista-previa';
    const ORDER = ['edit', 'preview'];

    const SWIPE_MIN_DISTANCE_PX = 64;
    const SWIPE_DIRECTION_RATIO = 1.6;
    const SWIPE_MAX_DURATION_MS = 700;
    const SWIPE_EDGE_GUARD_PX = 24;
    const SWIPE_IGNORED_TARGETS = 'input, textarea, select, [contenteditable="true"], [data-no-swipe]';
    const SIDE_BY_SIDE_QUERY = '(min-width: 1000px)';

    const app = document.getElementById('app');
    const tabs = [...document.querySelectorAll('[data-view-target]')];
    const scrollPositions = { edit: 0, preview: 0 };
    let current = 'edit';

    function viewFromHash() {
        const { hash } = window.location;
        return hash === HASHES.preview || hash === LEGACY_PREVIEW_HASH ? 'preview' : 'edit';
    }

    function show(view) {
        const changed = view !== current;
        if (changed) {
            scrollPositions[current] = window.scrollY;
            app.dataset.direction = ORDER.indexOf(view) > ORDER.indexOf(current) ? 'next' : 'prev';
            current = view;
        }
        app.dataset.view = view;
        tabs.forEach(tab => {
            const selected = tab.dataset.viewTarget === view;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
        if (changed) window.scrollTo(0, scrollPositions[view]);
    }

    function go(view) {
        if (view === current) return;
        show(view);
        try {
            window.location.hash = HASHES[view];
        } catch (error) {
            return;
        }
    }

    function handleKeydown(event) {
        const index = ORDER.indexOf(current);
        const target = {
            ArrowLeft: ORDER[(index + ORDER.length - 1) % ORDER.length],
            ArrowRight: ORDER[(index + 1) % ORDER.length],
            Home: ORDER[0],
            End: ORDER[ORDER.length - 1]
        }[event.key];
        if (!target) return;
        event.preventDefault();
        go(target);
        tabs.find(tab => tab.dataset.viewTarget === target).focus();
    }

    function scrollsHorizontally(element) {
        for (let node = element; node && node !== document.body; node = node.parentElement) {
            const { overflowX } = window.getComputedStyle(node);
            if ((overflowX === 'auto' || overflowX === 'scroll') && node.scrollWidth > node.clientWidth) return true;
        }
        return false;
    }

    function bindSwipe() {
        const sideBySide = window.matchMedia(SIDE_BY_SIDE_QUERY);
        let start = null;

        document.addEventListener('touchstart', event => {
            start = null;
            if (sideBySide.matches || event.touches.length !== 1) return;
            if (window.visualViewport && window.visualViewport.scale > 1.05) return;
            const touch = event.touches[0];
            if (touch.clientX < SWIPE_EDGE_GUARD_PX || touch.clientX > window.innerWidth - SWIPE_EDGE_GUARD_PX) return;
            const target = event.target instanceof Element ? event.target : null;
            if (target && (target.closest(SWIPE_IGNORED_TARGETS) || scrollsHorizontally(target))) return;
            start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
        }, { passive: true });

        document.addEventListener('touchcancel', () => { start = null; }, { passive: true });

        document.addEventListener('touchend', event => {
            if (!start) return;
            const { x, y, time } = start;
            start = null;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - x;
            const dy = touch.clientY - y;
            if (event.timeStamp - time > SWIPE_MAX_DURATION_MS) return;
            if (Math.abs(dx) < SWIPE_MIN_DISTANCE_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_DIRECTION_RATIO) return;
            const target = ORDER[ORDER.indexOf(current) + (dx < 0 ? 1 : -1)];
            if (target) go(target);
        }, { passive: true });
    }

    function init() {
        tabs.forEach(tab => {
            tab.addEventListener('click', () => go(tab.dataset.viewTarget));
            tab.addEventListener('keydown', handleKeydown);
        });
        document.getElementById('btn-go-preview').addEventListener('click', () => go('preview'));
        window.addEventListener('hashchange', () => show(viewFromHash()));
        bindSwipe();
        show(viewFromHash());
    }

    ServiceProgram.viewSwitcher = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026