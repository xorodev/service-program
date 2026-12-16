(() => {
    'use strict';

    const WIDE_QUERY = '(min-width: 1000px)';
    const { uiPrefs } = ServiceProgram;

    function readSaved() {
        const saved = uiPrefs.read().collapsed;
        return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    }

    function init() {
        const wide = window.matchMedia(WIDE_QUERY);
        const state = {};
        const saved = readSaved();
        const groups = [...document.querySelectorAll('[data-collapsible-group]')];

        function persist() {
            uiPrefs.set('collapsed', { ...state });
        }

        function apply(group, collapsed) {
            const key = group.dataset.collapsibleGroup;
            const button = group.querySelector('.panel-toggle');
            const label = button.dataset.label;
            state[key] = collapsed;
            group.classList.toggle('is-collapsed', collapsed);
            button.setAttribute('aria-expanded', String(!collapsed));
            button.setAttribute('aria-label', `${collapsed ? 'Maximizar' : 'Minimizar'} ${label}`);
            button.title = collapsed ? 'Maximizar' : 'Minimizar';
        }

        groups.forEach(group => {
            const key = group.dataset.collapsibleGroup;
            const head = group.querySelector('.panel-head');
            const button = group.querySelector('.panel-toggle');
            apply(group, saved[key] === true);
            const toggle = () => {
                if (!wide.matches) return;
                apply(group, !group.classList.contains('is-collapsed'));
                persist();
            };
            button.addEventListener('click', event => {
                event.stopPropagation();
                toggle();
            });
            head.addEventListener('click', toggle);
        });
    }

    ServiceProgram.panelCollapse = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026