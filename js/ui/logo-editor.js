(() => {
    'use strict';

    const { THEMES } = ServiceProgram.themeConfig;
    const { LOGO_SIZES, DEFAULT_LOGO_SIZE, LOGO_SIZE_LIMITS, LOGO_BORDER } = ServiceProgram.programConfig;
    const { MIN_PX, MAX_PX, STEP_PX } = LOGO_SIZE_LIMITS;
    const { logoCropper } = ServiceProgram;

    const SIZE_CLASS_PATTERN = /\b(w-11|h-11|mb-2)\b/g;
    const MODE_THEME = 'theme';
    const MODE_CUSTOM = 'custom';
    const BORDER_THEME = LOGO_BORDER.MODES.THEME;
    const BORDER_DOMINANT = LOGO_BORDER.MODES.DOMINANT;
    const BORDER_CUSTOM = LOGO_BORDER.MODES.CUSTOM;

    const preview = document.getElementById('logo-preview');
    const previewSvg = preview.querySelector('svg');
    const previewImage = preview.querySelector('img');
    const modeButtons = [...document.querySelectorAll('[data-logo-mode]')];
    const uploadButton = document.getElementById('btn-logo-upload');
    const uploadLabel = uploadButton.querySelector('span');
    const resetButton = document.getElementById('btn-reset-logo');
    const fileInput = document.getElementById('logo-file');
    const hint = document.getElementById('logo-hint');
    const panel = document.getElementById('logo-panel');
    const sizeButtons = [...document.querySelectorAll('button[data-logo-size]')];
    const sizeReset = document.getElementById('btn-reset-logo-size');
    const sizeHint = document.getElementById('logo-size-hint');
    const sizeCustom = document.getElementById('logo-size-custom');
    const sizeRange = document.getElementById('logo-size-range');
    const sizeOutput = document.getElementById('logo-size-output');
    const sizeMinus = document.getElementById('btn-logo-size-minus');
    const sizePlus = document.getElementById('btn-logo-size-plus');
    const borderButtons = [...document.querySelectorAll('button[data-logo-border]')];
    const borderReset = document.getElementById('btn-reset-logo-border');
    const borderHint = document.getElementById('logo-border-hint');
    const borderCustom = document.getElementById('logo-border-custom');
    const borderColor = document.getElementById('logo-border-color');
    const borderOutput = document.getElementById('logo-border-output');

    let handlers = null;
    let busy = false;
    let viewMode = MODE_THEME;
    let themeBorder = null;

    function themeName() {
        return THEMES[handlers.getTheme()].name;
    }

    function render() {
        const { mode, custom } = handlers.getLogo();
        const theme = THEMES[handlers.getTheme()];
        const useCustom = mode === MODE_CUSTOM && custom !== null;
        preview.className = `logo-preview ${theme.iconWrap.replace(SIZE_CLASS_PATTERN, '')}`;
        previewSvg.innerHTML = theme.emblem || ServiceProgram.themeConfig.DEFAULT_EMBLEM;
        if (useCustom) {
            if (previewImage.getAttribute('src') !== custom.dataUrl) previewImage.src = custom.dataUrl;
        } else {
            previewImage.removeAttribute('src');
        }
        preview.dataset.logo = useCustom ? MODE_CUSTOM : MODE_THEME;
        modeButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.logoMode === viewMode));
        });
        uploadButton.hidden = viewMode !== MODE_CUSTOM;
        uploadLabel.textContent = custom ? 'Cambiar imagen' : 'Subir imagen';
        resetButton.disabled = !useCustom;
        renderSize();
        renderBorder();
        hint.textContent = useCustom
            ? '¡Logotipo personalizado activo en todos los temas!'
            : viewMode === MODE_CUSTOM && !custom
                ? `Suba su imagen para utilizar su propio logotipo. Mientras tanto se utiliza el del tema ${themeName()}.`
                : custom
                ? `Utilizando el logotipo del tema ${themeName()}. Su imagen guardada sigue disponible en la opción «Personalizado».`
                : `Utilizando el logotipo del tema ${themeName()}.`;
    }

    function renderSize() {
        const { size, px } = handlers.getSize();
        const { label } = LOGO_SIZES[size];
        sizeButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.logoSize === size));
        });
        const isDefaultSize = px === LOGO_SIZES[DEFAULT_LOGO_SIZE].px;
        sizeReset.disabled = isDefaultSize;
        sizeCustom.hidden = size !== 'custom';
        sizeRange.value = String(px);
        sizeRange.setAttribute('aria-valuetext', `${px}px`);
        sizeOutput.textContent = `${px}px`;
        sizeMinus.disabled = px <= MIN_PX;
        sizePlus.disabled = px >= MAX_PX;
        sizeHint.textContent = size === 'custom'
            ? `Tamaño personalizado: ${px}px (mínimo ${MIN_PX}px, máximo ${MAX_PX}px).`
            : isDefaultSize
                ? `Tamaño predeterminado: ${label} (${px}px).`
                : `Tamaño actual: ${label} (${px}px).`;
    }

    function borderMessage(mode, color, applied) {
        if (mode === BORDER_CUSTOM) return `Color personalizado del borde: ${color.toUpperCase()}.`;
        if (mode === BORDER_THEME) return `Utilizando el borde del tema ${themeName()}.`;
        if (applied) return `Utilizando el color más usado de su imagen: ${applied.toUpperCase()}.`;
        if (handlers.getLogo().mode !== MODE_CUSTOM) {
            return `El color más usado se aplicará cuando utilice el logotipo «Personalizado». Mientras tanto se utiliza el borde del tema ${themeName()}.`;
        }
        return 'Detectando el color más usado de su imagen...';
    }

    function readThemeBorder() {
        const channels = getComputedStyle(preview).borderTopColor.match(/\d+(\.\d+)?/g).slice(0, 3);
        return `#${channels.map(channel => Math.round(Number(channel)).toString(16).padStart(2, '0')).join('')}`;
    }

    function renderBorder() {
        const { mode, color, applied } = handlers.getBorder();
        const hasCustomLogo = handlers.getLogo().custom !== null;
        borderButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.logoBorder === mode));
            if (button.dataset.logoBorder === BORDER_DOMINANT) button.disabled = !hasCustomLogo;
        });
        preview.style.removeProperty('border-color');
        themeBorder = readThemeBorder();
        if (applied) preview.style.setProperty('border-color', applied);
        borderReset.disabled = mode === BORDER_THEME || (mode === BORDER_CUSTOM && color === themeBorder);
        borderCustom.hidden = mode !== BORDER_CUSTOM;
        borderColor.value = color;
        borderOutput.textContent = color.toUpperCase();
        borderHint.textContent = borderMessage(mode, color, applied);
    }

    async function processFile(file) {
        if (busy || !file) return;
        busy = true;
        panel.setAttribute('aria-busy', 'true');
        uploadButton.disabled = true;
        try {
            const result = await ServiceProgram.pending.run(uploadButton, () => logoCropper.open(file));
            if (result.status === 'applied') {
                viewMode = MODE_CUSTOM;
                handlers.onApply(result.dataUrl);
            }
            else if (result.status === 'error') handlers.notify(result.message);
        } finally {
            busy = false;
            panel.removeAttribute('aria-busy');
            uploadButton.disabled = false;
            fileInput.value = '';
            render();
        }
    }

    function openPicker() {
        if (!busy) fileInput.click();
    }

    function bindDrop() {
        let depth = 0;
        const hasFiles = event => [...(event.dataTransfer?.types || [])].includes('Files');
        panel.addEventListener('dragenter', event => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            depth += 1;
            panel.classList.add('is-dropping');
        });
        panel.addEventListener('dragover', event => {
            if (hasFiles(event)) event.preventDefault();
        });
        panel.addEventListener('dragleave', () => {
            depth = Math.max(0, depth - 1);
            if (depth === 0) panel.classList.remove('is-dropping');
        });
        panel.addEventListener('drop', event => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            depth = 0;
            panel.classList.remove('is-dropping');
            viewMode = MODE_CUSTOM;
            render();
            processFile(event.dataTransfer.files[0]);
        });
    }

    function init(options) {
        handlers = options;
        fileInput.accept = logoCropper.ACCEPT;
        uploadButton.addEventListener('click', openPicker);
        fileInput.addEventListener('change', () => processFile(fileInput.files[0]));
        modeButtons.forEach(button => {
            button.addEventListener('click', () => {
                const target = button.dataset.logoMode;
                const { mode, custom } = handlers.getLogo();
                viewMode = target;
                if (target === MODE_THEME) {
                    if (mode !== MODE_THEME) handlers.onUseTheme();
                } else if (custom && mode !== MODE_CUSTOM) {
                    handlers.onUseCustom();
                }
                render();
            });
        });
        sizeButtons.forEach(button => {
            const { label, px } = LOGO_SIZES[button.dataset.logoSize];
            button.textContent = label;
            button.title = px === null ? `${label}: De ${MIN_PX}px a ${MAX_PX}px` : `${label}: ${px}px`;
            button.addEventListener('click', () => handlers.onSizeChange(button.dataset.logoSize, handlers.getSize().px));
        });
        sizeRange.min = String(MIN_PX);
        sizeRange.max = String(MAX_PX);
        sizeRange.step = String(STEP_PX);
        sizeRange.addEventListener('input', () => handlers.onSizeChange('custom', Number(sizeRange.value)));
        sizeMinus.addEventListener('click', () => handlers.onSizeChange('custom', handlers.getSize().px - STEP_PX));
        sizePlus.addEventListener('click', () => handlers.onSizeChange('custom', handlers.getSize().px + STEP_PX));
        sizeReset.addEventListener('click', handlers.onSizeReset);
        borderButtons.forEach(button => {
            button.addEventListener('click', () => {
                const mode = button.dataset.logoBorder;
                const enteringCustom = mode === BORDER_CUSTOM && handlers.getBorder().mode !== BORDER_CUSTOM;
                handlers.onBorderChange(mode, enteringCustom ? themeBorder : undefined);
            });
        });
        borderColor.addEventListener('input', () => handlers.onBorderChange(BORDER_CUSTOM, borderColor.value));
        borderReset.addEventListener('click', handlers.onBorderReset);
        resetButton.addEventListener('click', () => {
            handlers.onReset();
            if (handlers.getLogo().mode !== MODE_CUSTOM) viewMode = MODE_THEME;
            render();
        });
        bindDrop();
        sync();
    }

    function sync() {
        viewMode = handlers.getLogo().mode === MODE_CUSTOM ? MODE_CUSTOM : MODE_THEME;
        render();
    }

    ServiceProgram.logoEditor = Object.freeze({ init, render, sync });
})();
// Created by: @xorodev (CipherCoreDev). 2026