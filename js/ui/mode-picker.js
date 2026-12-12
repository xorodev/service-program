(() => {
    'use strict';

    const { THEMES, GROUP_LABELS, MODE_ORDER } = ServiceProgram.themeConfig;

    const PREFERENCES_KEY = 'service-program:ui-v1';
    const WIDE_QUERY = '(min-width: 640px)';

    const CHIP_CLASS = 'mode-chip inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold leading-none transition-all';

    function createChip(key, theme) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.theme = key;
        button.className = `${CHIP_CLASS} ${theme.chip}`;
        button.setAttribute('aria-pressed', 'false');
        button.innerHTML = `<svg class="icon w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">${theme.emblem}</svg>`;
        const label = document.createElement('span');
        label.textContent = theme.name;
        button.append(label);
        return button;
    }

    function readPreferences() {
        try {
            const saved = JSON.parse(window.localStorage.getItem(PREFERENCES_KEY));
            const open = saved && typeof saved === 'object' ? saved.modesOpen : null;
            return {
                compact: typeof open?.compact === 'boolean' ? open.compact : null,
                wide: typeof open?.wide === 'boolean' ? open.wide : null
            };
        } catch (error) {
            return { compact: null, wide: null };
        }
    }

    function writePreferences(modesOpen) {
        try {
            window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ modesOpen }));
        } catch (error) {
            console.warn('Interface preferences could not be stored:', error);
        }
    }

    function bindDetails(details) {
        const media = window.matchMedia(WIDE_QUERY);
        const preferences = readPreferences();
        let applied = null;

        const layout = () => (media.matches ? 'wide' : 'compact');

        function apply() {
            const saved = preferences[layout()];
            applied = saved === null ? media.matches : saved;
            details.open = applied;
        }

        details.addEventListener('toggle', () => {
            if (details.open === applied) return;
            applied = details.open;
            preferences[layout()] = applied;
            writePreferences({ compact: preferences.compact, wide: preferences.wide });
        });
        media.addEventListener('change', apply);
        apply();
    }

    function init() {
        const container = document.getElementById('mode-groups');
        const groups = Object.entries(GROUP_LABELS).map(([group, title]) => {
            const section = document.createElement('div');
            section.className = 'mode-group';
            const heading = document.createElement('p');
            heading.className = 'mode-group-title';
            heading.textContent = title;
            const list = document.createElement('div');
            list.className = 'flex flex-wrap items-center justify-center gap-2';
            list.setAttribute('role', 'group');
            list.setAttribute('aria-label', title);
            MODE_ORDER
                .filter(key => THEMES[key].group === group)
                .forEach(key => list.append(createChip(key, THEMES[key])));
            section.append(heading, list);
            return section;
        });
        container.replaceChildren(...groups);

        bindDetails(document.getElementById('mode-details'));
    }

    ServiceProgram.modePicker = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026