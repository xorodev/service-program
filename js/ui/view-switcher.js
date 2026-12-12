(() => {
    'use strict';

    const HASHES = Object.freeze({ edit: '#/edit', preview: '#/preview' });
    const LEGACY_PREVIEW_HASH = '#/vista-previa';
    const ORDER = ['edit', 'preview'];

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

    function init() {
        tabs.forEach(tab => {
            tab.addEventListener('click', () => go(tab.dataset.viewTarget));
            tab.addEventListener('keydown', handleKeydown);
        });
        document.getElementById('btn-go-preview').addEventListener('click', () => go('preview'));
        window.addEventListener('hashchange', () => show(viewFromHash()));
        show(viewFromHash());
    }

    ServiceProgram.viewSwitcher = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026