(() => {
    'use strict';

    const { THEMES, DEFAULT_THEME, DEFAULT_EMBLEM, DEFAULT_GLYPH } = ServiceProgram.themeConfig;

    const SINGLE_TARGETS = [
        ['program-card', 'card'],
        ['theme-title', 'title'],
        ['theme-date', 'date'],
        ['theme-date-icon', 'dateIcon'],
        ['theme-footer', 'footer'],
        ['theme-quote', 'quote'],
        ['theme-blessing', 'blessing'],
        ['theme-icon-wrap', 'iconWrap'],
        ['theme-divider-l', 'divL'],
        ['theme-divider-r', 'divR'],
        ['theme-dove', 'dove']
    ];

    const GROUP_TARGETS = [
        ['.theme-item', 'item'],
        ['.theme-icon', 'icon'],
        ['.theme-label', 'label'],
        ['.theme-val', 'val']
    ];

    let appliedCornerClass = null;

    function applyCorners(cornerClass) {
        document.querySelectorAll('.corner').forEach(corner => {
            if (appliedCornerClass) corner.classList.remove(appliedCornerClass);
            corner.classList.add(cornerClass);
        });
        appliedCornerClass = cornerClass;
    }

    function apply(name) {
        if (!Object.prototype.hasOwnProperty.call(THEMES, name)) return false;
        const theme = THEMES[name];
        SINGLE_TARGETS.forEach(([id, key]) => {
            document.getElementById(id).setAttribute('class', theme[key]);
        });
        GROUP_TARGETS.forEach(([selector, key]) => {
            document.querySelectorAll(selector).forEach(element => {
                element.className = theme[key];
            });
        });
        document.querySelector('#theme-icon-wrap svg').innerHTML = theme.emblem || DEFAULT_EMBLEM;
        document.querySelector('#theme-dove svg').innerHTML = theme.glyph || DEFAULT_GLYPH;
        document.querySelectorAll('[data-theme]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.theme === name));
        });
        const current = document.getElementById('mode-current');
        if (current) current.textContent = theme.group ? theme.name : '';
        const resetButton = document.getElementById('btn-reset-theme');
        if (resetButton) resetButton.disabled = name === DEFAULT_THEME;
        applyCorners(theme.corner);
        document.documentElement.style.setProperty('--selection-bg', theme.selectionBg);
        document.documentElement.style.setProperty('--selection-text', theme.selectionText);
        return true;
    }

    ServiceProgram.themeManager = Object.freeze({ apply });
})();
// Created by: @xorodev (CipherCoreDev). 2026