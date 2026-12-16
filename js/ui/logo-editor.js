(() => {
    'use strict';

    const { THEMES } = ServiceProgram.themeConfig;
    const { logoCropper } = ServiceProgram;

    const SIZE_CLASS_PATTERN = /\b(w-11|h-11|mb-2)\b/g;
    const MODE_THEME = 'theme';
    const MODE_CUSTOM = 'custom';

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

    let handlers = null;
    let busy = false;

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
            button.setAttribute('aria-pressed', String(button.dataset.logoMode === (useCustom ? MODE_CUSTOM : MODE_THEME)));
        });
        uploadLabel.textContent = custom ? 'Cambiar imagen' : 'Subir imagen';
        resetButton.disabled = !useCustom;
        hint.textContent = useCustom
            ? '¡Logotipo personalizado activo en todos los temas!'
            : custom
                ? `Utilizando el logotipo del tema ${themeName()}. Su imagen guardada sigue disponible en la opción «Personalizado».`
                : `Utilizando el logotipo del tema ${themeName()}.`;
    }

    async function processFile(file) {
        if (busy || !file) return;
        busy = true;
        panel.setAttribute('aria-busy', 'true');
        uploadButton.disabled = true;
        try {
            const result = await logoCropper.open(file);
            if (result.status === 'applied') handlers.onApply(result.dataUrl);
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
                if (target === MODE_THEME) {
                    if (mode !== MODE_THEME) handlers.onUseTheme();
                } else if (custom) {
                    if (mode !== MODE_CUSTOM) handlers.onUseCustom();
                } else {
                    openPicker();
                }
                render();
            });
        });
        resetButton.addEventListener('click', () => {
            handlers.onReset();
            render();
        });
        bindDrop();
        render();
    }

    ServiceProgram.logoEditor = Object.freeze({ init, render });
})();
// Created by: @xorodev (CipherCoreDev). 2026