(() => {
    'use strict';

    const { FIELDS, FOOTER } = ServiceProgram.programConfig;
    const { displayValue, isOmitted, isPending } = ServiceProgram.textUtils;
    const { formatLongDate } = ServiceProgram.dateUtils;

    const card = document.getElementById('program-card');
    const titleElement = document.getElementById('theme-title');
    const logoWrap = document.getElementById('theme-icon-wrap');
    const logoImage = document.getElementById('theme-logo');
    const valueElements = new Map();
    const rowElements = new Map();

    function createRow(field) {
        const row = document.createElement('div');
        row.className = 'theme-item';

        const labelGroup = document.createElement('div');
        labelGroup.className = 'flex items-center gap-2.5 shrink-0';

        const iconBox = document.createElement('div');
        iconBox.className = 'theme-icon';
        iconBox.innerHTML = field.icon;

        const label = document.createElement('span');
        label.className = 'theme-label';
        label.textContent = `${field.label}:`;

        const value = document.createElement('span');
        value.className = 'theme-val';

        labelGroup.append(iconBox, label);
        row.append(labelGroup, value);
        valueElements.set(field.id, value);
        rowElements.set(field.id, row);
        return row;
    }

    function renderValue(id, value) {
        const element = valueElements.get(id);
        element.textContent = displayValue(value);
        element.toggleAttribute('data-value-pending', isPending(value));
        rowElements.get(id).hidden = isOmitted(value);
    }

    function renderDate(iso) {
        document.getElementById('program-date-text').textContent = `${formatLongDate(iso)}`;
    }

    function renderTitle(title) {
        if (titleElement.textContent !== title) titleElement.textContent = title;
        ServiceProgram.titleFit?.fit(card);
    }

    function renderLogo({ mode, custom }) {
        const useCustom = mode === 'custom' && custom !== null;
        if (useCustom && logoImage.getAttribute('src') !== custom.dataUrl) logoImage.src = custom.dataUrl;
        if (!useCustom) logoImage.removeAttribute('src');
        logoWrap.dataset.logo = useCustom ? 'custom' : 'theme';
    }

    function renderLogoSize(size, px) {
        logoWrap.style.setProperty('--logo-size', `${px}px`);
        logoWrap.dataset.logoSize = size;
    }

    function renderLogoBorder(color) {
        if (color) logoWrap.style.setProperty('border-color', color);
        else logoWrap.style.removeProperty('border-color');
    }

    function renderOrder(order) {
        const container = document.getElementById('participations');
        ServiceProgram.motion.flip(container, () => container.append(...order.map(id => rowElements.get(id))));
    }

    function render(snapshot, logo) {
        renderTitle(snapshot.title);
        if (logo) renderLogo(logo);
        renderLogoSize(snapshot.logoSize, snapshot.logoPx);
        renderLogoBorder(snapshot.logoBorder);
        renderDate(snapshot.date);
        renderOrder(snapshot.order);
        FIELDS.forEach(field => renderValue(field.id, snapshot.values[field.id]));
    }

    function init(snapshot, logo) {
        document.getElementById('participations').replaceChildren(...FIELDS.map(createRow));
        document.getElementById('theme-quote').textContent = `"${FOOTER.quote}"`;
        document.getElementById('theme-blessing').textContent = FOOTER.blessing;
        render(snapshot, logo);
    }

    ServiceProgram.programView = Object.freeze({ init, render, renderValue, renderDate, renderOrder, renderTitle, renderLogo, renderLogoSize, renderLogoBorder });
})();
// Created by: @xorodev (CipherCoreDev). 2026