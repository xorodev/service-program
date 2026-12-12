(() => {
    'use strict';

    const { THEMES, GROUP_LABELS } = ServiceProgram.themeConfig;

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
            Object.entries(THEMES)
                .filter(([, theme]) => theme.group === group)
                .forEach(([key, theme]) => list.append(createChip(key, theme)));
            section.append(heading, list);
            return section;
        });
        container.replaceChildren(...groups);

        const details = document.getElementById('mode-details');
        details.open = window.matchMedia('(min-width: 640px)').matches;
    }

    ServiceProgram.modePicker = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026