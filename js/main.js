(() => {
    'use strict';

    const {
        programState,
        programView,
        themeManager,
        themeConfig,
        modePicker,
        editor,
        titleEditor,
        logoEditor,
        titleFit,
        viewSwitcher,
        panelCollapse,
        previewNotice,
        installThanks,
        installPrompt,
        syncDialog,
        backToTop,
        report,
        connectionNotice,
        toast,
        clipboard,
        shareText,
        imageExporter,
        dateUtils,
        programConfig
    } = ServiceProgram;

    const card = document.getElementById('program-card');
    const exportButtons = [document.getElementById('btn-download'), document.getElementById('btn-share')];
    const { ShareResult } = imageExporter;
    const SHARE_MESSAGES = Object.freeze({
        [ShareResult.SHARED]: '¡La imagen se compartió correctamente!',
        [ShareResult.CANCELLED]: '¡Se canceló el envío de la imagen!',
        [ShareResult.DOWNLOADED]: 'Su dispositivo no permite compartir directamente. ¡La imagen se guardó! Envíela manualmente en WhatsApp.',
        [ShareResult.RETRY]: '¡La imagen está lista! Presione en: "Compartir", nuevamente para enviarla.'
    });

    const BOOT_ANIMATION_MS = 1100;
    const appElement = document.getElementById('app');
    const resetButton = document.getElementById('btn-reset');
    const CREDITS_LABEL = 'Created by:';
    const CREDITS_AUTHOR = 'Wilfredo Rodríguez Barahona';
    const APP_VERSION = 'v1.0.0-stable';
    let exporting = false;

    function createInfoLine(label, value) {
        const line = document.createElement('span');
        line.className = 'site-version';
        const strong = document.createElement('strong');
        strong.textContent = value || '';
        line.append(label, strong);
        line.hidden = !value;
        return line;
    }

    function renderCredits() {
        const footer = document.createElement('footer');
        footer.className = 'site-credits';
        const author = document.createElement('strong');
        author.textContent = CREDITS_AUTHOR;
        const updateLine = createInfoLine('Latest Update: ', '');
        const credits = document.createElement('span');
        credits.className = 'site-created';
        credits.append(`${CREDITS_LABEL} `, author);
        footer.append(createInfoLine('Version: ', APP_VERSION), updateLine, credits);
        appElement.after(footer);
        ServiceProgram.lastUpdate.load(text => {
            if (!text) return;
            updateLine.querySelector('strong').textContent = text;
            updateLine.hidden = false;
        });
    }

    function updateResetButton() {
        resetButton.disabled = programState.isDefault();
    }

    function handleValueChange(id, raw) {
        programView.renderValue(id, programState.setValue(id, raw));
        updateResetButton();
    }

    function keepFieldInPlace(id, update) {
        const field = document.getElementById(`field-${id}`).closest('.editor-field');
        const topBefore = field.getBoundingClientRect().top;
        update();
        const shift = field.getBoundingClientRect().top - topBefore;
        if (Math.abs(shift) < 1) return;
        window.scrollTo({ left: window.scrollX, top: window.scrollY + shift, behavior: 'instant' });
    }

    function handleMove(id, delta) {
        let moved = false;
        keepFieldInPlace(id, () => {
            moved = programState.moveField(id, delta);
            if (!moved) return;
            const { order } = programState.snapshot();
            programView.renderOrder(order);
            editor.renderOrder(order, id, delta);
        });
        if (!moved) return;
        updateResetButton();
        const { order } = programState.snapshot();
        const position = order.indexOf(id) + 1;
        document.getElementById('order-status').textContent =
            `${programConfig.FIELD_BY_ID[id].label} ahora está en la posición ${position} de ${order.length}.`;
    }

    const DATE_REFRESH_BUFFER_MS = 500;
    let dateRefreshTimer = null;

    function refreshAutomaticDate() {
        if (!programState.refreshDate()) return;
        const { date } = programState.snapshot();
        programView.renderDate(date);
        editor.renderDate(date);
        updateResetButton();
        toast.show(`¡La fecha se actualizó automáticamente al ${dateUtils.formatLongDate(date).toLocaleLowerCase('es')}!`);
    }

    function scheduleDateRefresh() {
        clearTimeout(dateRefreshTimer);
        dateRefreshTimer = setTimeout(() => {
            refreshAutomaticDate();
            scheduleDateRefresh();
        }, dateUtils.msUntilNextCutoff() + DATE_REFRESH_BUFFER_MS);
    }

    function handleDateChange(iso) {
        if (programState.setDate(iso)) programView.renderDate(iso);
        updateResetButton();
    }

    function handleWeekdayChange(weekday) {
        if (!programState.setWeekday(weekday)) return;
        const { date } = programState.snapshot();
        programView.renderDate(date);
        editor.renderDate(date);
        updateResetButton();
        toast.show(`¡El día del servicio ahora es ${dateUtils.WEEKDAYS[weekday].toLocaleLowerCase('es')}!`);
    }

    function handleReset() {
        if (!window.confirm('¿Desea restablecer todos los valores del programa?')) return;
        programState.reset();
        const snapshot = programState.snapshot();
        programView.render(snapshot, programState.getLogo());
        editor.sync(snapshot, programState.getWeekday());
        titleEditor.sync(programState.getTitle());
        logoEditor.sync();
        updateResetButton();
        toast.show('¡Los valores se restablecieron correctamente!');
    }

    async function handleCopy() {
        const copied = await clipboard.copyText(shareText.build(programState.snapshot()));
        toast.show(copied ? '¡El texto se copió al portapapeles!' : 'No fue posible copiar el texto. Inténtelo nuevamente...');
    }

    function setExporting(active) {
        exporting = active;
        exportButtons.forEach(button => {
            button.disabled = active;
        });
    }

    function buildExportRequest() {
        const snapshot = programState.snapshot();
        return {
            fileName: `${dateUtils.buildFileLabel(snapshot.date)}.png`,
            cacheKey: JSON.stringify(snapshot)
        };
    }

    async function runExport(startMessage, task) {
        if (exporting) return;
        setExporting(true);
        toast.show(startMessage);
        try {
            toast.show(await task());
        } catch (error) {
            console.error('Card export failed:', error);
            toast.show('No fue posible generar la imagen. Inténtelo nuevamente o tome una captura de pantalla...');
        } finally {
            setExporting(false);
        }
    }

    function handleDownload() {
        return runExport('Generando la imagen, por favor espere...', async () => {
            const { fileName, cacheKey } = buildExportRequest();
            const delivered = await imageExporter.exportCard(card, fileName, cacheKey);
            return delivered ? '¡La imagen se guardó correctamente!' : 'Se canceló el guardado de la imagen...';
        });
    }

    function handleShare() {
        return runExport('Preparando la imagen para compartir, por favor espere...', async () => {
            const { fileName, cacheKey } = buildExportRequest();
            return SHARE_MESSAGES[await imageExporter.shareCard(card, fileName, cacheKey)];
        });
    }

    function handleThemeChange(name) {
        if (!themeManager.apply(name)) return;
        programState.setTheme(name);
        logoEditor.render();
        ServiceProgram.motion.pop(document.getElementById('program-card'), { from: 0.985, duration: 420 });
    }

    function handleThemeReset() {
        const { DEFAULT_THEME, THEMES } = themeConfig;
        if (!window.confirm(`¿Desea restablecer el tema a ${THEMES[DEFAULT_THEME].name}?`)) return;
        handleThemeChange(DEFAULT_THEME);
        toast.show(`¡El tema se restableció a ${THEMES[DEFAULT_THEME].name}!`);
    }

    function handleTitleChange(raw) {
        programState.setTitle(raw);
        programView.renderTitle(programState.snapshot().title);
        updateResetButton();
    }

    function handleTitleReset() {
        const { DEFAULT_TITLE } = programConfig;
        if (!window.confirm(`¿Desea restablecer el título a "${DEFAULT_TITLE}"?`)) return;
        programState.setTitle(DEFAULT_TITLE);
        programView.renderTitle(programState.snapshot().title);
        titleEditor.sync(DEFAULT_TITLE);
        updateResetButton();
        toast.show(`¡El título se restableció a "${DEFAULT_TITLE}"!`);
    }

    function refreshLogoBorder() {
        programView.renderLogoBorder(programState.getLogoBorder().applied);
        logoEditor.render();
        updateResetButton();
    }

    function refreshLogo() {
        programView.renderLogo(programState.getLogo());
        refreshLogoBorder();
        ServiceProgram.motion.pop(document.getElementById('theme-icon-wrap'), { from: 0.8, duration: 420 });
    }

    async function refreshDominantColor() {
        if (await programState.detectDominantColor()) refreshLogoBorder();
    }

    function handleLogoApply(dataUrl) {
        const { ok, stored } = programState.setCustomLogo(dataUrl);
        if (!ok) {
            toast.show('No fue posible usar esa imagen. Elija otra...');
            return;
        }
        refreshLogo();
        toast.show(stored
            ? '¡El logotipo personalizado se aplicó a todos los temas!'
            : '¡El logotipo se aplicó, pero no se pudo guardar en este dispositivo y se perderá al cerrar la página!');
        refreshDominantColor();
    }

    function handleLogoSizeChange(size, px) {
        if (!programState.setLogoSize(size, px)) return;
        const current = programState.getLogoSize();
        programView.renderLogoSize(current.size, current.px);
        logoEditor.render();
        updateResetButton();
    }

    function handleLogoSizeReset() {
        const { LOGO_SIZES, DEFAULT_LOGO_SIZE } = programConfig;
        const { label, px } = LOGO_SIZES[DEFAULT_LOGO_SIZE];
        if (!window.confirm(`¿Desea restablecer el tamaño del círculo a "${label}" (${px}px)?`)) return;
        handleLogoSizeChange(DEFAULT_LOGO_SIZE);
        toast.show(`¡El tamaño del círculo se restableció a "${label}"!`);
    }

    function handleLogoBorderChange(mode, color) {
        if (!programState.setLogoBorder(mode, color)) return;
        refreshLogoBorder();
    }

    function handleLogoBorderReset() {
        const { THEMES } = themeConfig;
        const themeName = THEMES[programState.snapshot().theme].name;
        if (!window.confirm(`¿Desea restablecer el borde del círculo al color del tema ${themeName}?`)) return;
        handleLogoBorderChange(programConfig.LOGO_BORDER.MODES.THEME);
        toast.show(`¡El borde del círculo se restableció al del tema ${themeName}!`);
    }

    function handleLogoReset() {
        const { THEMES } = themeConfig;
        const themeName = THEMES[programState.snapshot().theme].name;
        if (!window.confirm(`¿Desea quitar su imagen y volver al logotipo del tema ${themeName}?`)) return;
        programState.discardCustomLogo();
        refreshLogo();
        toast.show(`¡El logotipo se restableció al del tema ${themeName}!`);
    }

    function syncSuccessMessage(data) {
        if (!Object.hasOwn(data, 'logo')) return '¡Los datos se sincronizaron correctamente! El logotipo no viaja en el código QR. Para transferirlo, use «Archivo con logotipo».';
        return data.logo ? '¡Los datos y el logotipo se sincronizaron correctamente!' : '¡Los datos se sincronizaron correctamente!';
    }

    function handleSyncApply(data) {
        if (!programState.importData(data)) {
            toast.show('No fue posible aplicar los datos. Inténtelo nuevamente...');
            return false;
        }
        const snapshot = programState.snapshot();
        themeManager.apply(snapshot.theme);
        programView.render(snapshot, programState.getLogo());
        editor.sync(snapshot, programState.getWeekday());
        titleEditor.sync(programState.getTitle());
        logoEditor.sync();
        updateResetButton();
        refreshDominantColor();
        toast.show(syncSuccessMessage(data));
        return true;
    }

    function bindControls() {
        document.getElementById('preview-view').addEventListener('click', event => {
            const button = event.target.closest('[data-theme]');
            if (button) handleThemeChange(button.dataset.theme);
        });
        document.getElementById('btn-reset-theme')?.addEventListener('click', handleThemeReset);
        document.getElementById('btn-copy').addEventListener('click', handleCopy);
        document.getElementById('btn-download').addEventListener('click', handleDownload);
        document.getElementById('btn-share').addEventListener('click', handleShare);
    }

    programState.init();
    renderCredits();
    const startBootAnimation = () => {
        appElement.classList.add('is-booting');
        window.setTimeout(() => appElement.classList.remove('is-booting'), BOOT_ANIMATION_MS);
    };
    if (ServiceProgram.loader) {
        ServiceProgram.loader.onReveal(startBootAnimation);
    } else {
        startBootAnimation();
    }

    programView.init(programState.snapshot(), programState.getLogo());
    titleFit.init(card);
    modePicker.init();
    themeManager.apply(programState.snapshot().theme);
    editor.init({
        getSnapshot: programState.snapshot,
        getWeekday: programState.getWeekday,
        onValueChange: handleValueChange,
        onDateChange: handleDateChange,
        onWeekdayChange: handleWeekdayChange,
        onMove: handleMove,
        onReset: handleReset
    });
    titleEditor.init({
        getTitle: programState.getTitle,
        onChange: handleTitleChange,
        onReset: handleTitleReset
    });
    logoEditor.init({
        getLogo: programState.getLogo,
        getTheme: () => programState.snapshot().theme,
        onApply: handleLogoApply,
        onUseTheme: () => {
            programState.useThemeLogo();
            refreshLogo();
        },
        onUseCustom: () => {
            programState.useCustomLogo();
            refreshLogo();
        },
        getSize: programState.getLogoSize,
        onSizeChange: handleLogoSizeChange,
        onSizeReset: handleLogoSizeReset,
        getBorder: programState.getLogoBorder,
        onBorderChange: handleLogoBorderChange,
        onBorderReset: handleLogoBorderReset,
        onReset: handleLogoReset,
        notify: toast.show
    });
    bindControls();
    updateResetButton();
    refreshDominantColor();
    panelCollapse.init();
    viewSwitcher.init();
    previewNotice?.init();
    installThanks?.init();
    installPrompt?.init();
    syncDialog?.init({
        getData: programState.exportData,
        getFullData: programState.exportFullData,
        sanitize: programState.sanitizeImport,
        onApply: handleSyncApply
    });
    backToTop?.init();
    report?.init({ getSnapshot: programState.snapshot, getWeekday: programState.getWeekday });
    connectionNotice?.init();
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
    scheduleDateRefresh();
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        refreshAutomaticDate();
        scheduleDateRefresh();
    });
})();
// Created by: @xorodev (CipherCoreDev). 2026