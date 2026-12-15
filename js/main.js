(() => {
    'use strict';

    const {
        programState,
        programView,
        themeManager,
        themeConfig,
        modePicker,
        editor,
        viewSwitcher,
        previewNotice,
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
    let exporting = false;

    function renderCredits() {
        const footer = document.createElement('footer');
        footer.className = 'site-credits';
        const author = document.createElement('strong');
        author.textContent = CREDITS_AUTHOR;
        footer.append(`${CREDITS_LABEL} `, author);
        appElement.after(footer);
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
        programView.render(snapshot);
        editor.sync(snapshot, programState.getWeekday());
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
        if (themeManager.apply(name)) programState.setTheme(name);
    }

    function handleThemeReset() {
        const { DEFAULT_THEME, THEMES } = themeConfig;
        if (!window.confirm(`¿Desea restablecer el tema a ${THEMES[DEFAULT_THEME].name}?`)) return;
        handleThemeChange(DEFAULT_THEME);
        toast.show(`¡El tema se restableció a ${THEMES[DEFAULT_THEME].name}!`);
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

    programView.init(programState.snapshot());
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
    bindControls();
    updateResetButton();
    viewSwitcher.init();
    previewNotice?.init();
    backToTop?.init();
    report?.init({ getSnapshot: programState.snapshot, getWeekday: programState.getWeekday });
    connectionNotice?.init();
    scheduleDateRefresh();
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        refreshAutomaticDate();
        scheduleDateRefresh();
    });
})();
// Created by: @xorodev (CipherCoreDev). 2026