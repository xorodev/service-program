(() => {
    'use strict';

    const { FIELDS, DEFAULT_ORDER } = ServiceProgram.programConfig;
    const { sanitizeValue } = ServiceProgram.textUtils;
    const { DEFAULT_WEEKDAY, isValidIsoDate, isValidWeekday, isPastDate, getNextWeekdayIso } = ServiceProgram.dateUtils;
    const { DEFAULT_THEME, THEMES } = ServiceProgram.themeConfig;
    const { storage, logoStore, logoColor } = ServiceProgram;
    const { DEFAULT_TITLE, LOGO_SIZES, DEFAULT_LOGO_SIZE, LOGO_SIZE_LIMITS, LOGO_BORDER } = ServiceProgram.programConfig;
    const { sanitizeTitle, effectiveTitle } = ServiceProgram.textUtils;
    const LOGO_MODES = Object.freeze({ THEME: 'theme', CUSTOM: 'custom' });
    const BORDER_MODES = LOGO_BORDER.MODES;

    const values = {};
    let weekday = DEFAULT_WEEKDAY;
    let date = getNextWeekdayIso(weekday);
    let theme = DEFAULT_THEME;
    let order = [...DEFAULT_ORDER];
    let title = DEFAULT_TITLE;
    let logoMode = LOGO_MODES.THEME;
    let logoSize = DEFAULT_LOGO_SIZE;
    let logoCustomPx = LOGO_SIZE_LIMITS.DEFAULT_CUSTOM_PX;
    let customLogo = null;
    let logoBorderMode = LOGO_BORDER.DEFAULT_MODE;
    let logoBorderColor = LOGO_BORDER.DEFAULT_CUSTOM_COLOR;
    let dominantColor = null;

    function applyDefaults() {
        title = DEFAULT_TITLE;
        logoMode = LOGO_MODES.THEME;
        logoSize = DEFAULT_LOGO_SIZE;
        logoCustomPx = LOGO_SIZE_LIMITS.DEFAULT_CUSTOM_PX;
        logoBorderMode = LOGO_BORDER.DEFAULT_MODE;
        logoBorderColor = LOGO_BORDER.DEFAULT_CUSTOM_COLOR;
        weekday = DEFAULT_WEEKDAY;
        date = getNextWeekdayIso(weekday);
        order = [...DEFAULT_ORDER];
        FIELDS.forEach(field => {
            values[field.id] = '';
        });
    }

    function isPlainObject(candidate) {
        return candidate !== null && typeof candidate === 'object' && !Array.isArray(candidate);
    }

    function isValidTheme(name) {
        return typeof name === 'string' && Object.prototype.hasOwnProperty.call(THEMES, name);
    }

    function isValidBorderColor(candidate) {
        return typeof candidate === 'string' && LOGO_BORDER.COLOR_PATTERN.test(candidate);
    }

    function isValidOrder(candidate) {
        return Array.isArray(candidate) &&
            candidate.length === DEFAULT_ORDER.length &&
            new Set(candidate).size === DEFAULT_ORDER.length &&
            candidate.every(id => DEFAULT_ORDER.includes(id));
    }

    function restore() {
        const saved = storage.read();
        if (!isPlainObject(saved)) return;
        if (isValidWeekday(saved.weekday)) {
            weekday = saved.weekday;
            date = getNextWeekdayIso(weekday);
        }
        if (typeof saved.date === 'string' && isValidIsoDate(saved.date) && !isPastDate(saved.date)) {
            date = saved.date;
        }
        if (isValidTheme(saved.theme)) {
            theme = saved.theme;
        }
        if (isValidOrder(saved.order)) {
            order = [...saved.order];
        }
        if (typeof saved.title === 'string') {
            title = effectiveTitle(sanitizeTitle(saved.title));
        }
        if (Object.hasOwn(LOGO_SIZES, saved.logoSize)) {
            logoSize = saved.logoSize;
        }
        if (Number.isFinite(saved.logoCustomPx)) {
            logoCustomPx = clampLogoPx(saved.logoCustomPx);
        }
        if (customLogo && saved.logoMode === LOGO_MODES.CUSTOM) {
            logoMode = LOGO_MODES.CUSTOM;
        }
        if (isValidBorderColor(saved.logoBorderColor)) {
            logoBorderColor = saved.logoBorderColor.toLowerCase();
        }
        if (saved.logoBorderMode === BORDER_MODES.CUSTOM || (saved.logoBorderMode === BORDER_MODES.DOMINANT && customLogo)) {
            logoBorderMode = saved.logoBorderMode;
        }
        if (!isPlainObject(saved.values)) return;
        FIELDS.forEach(field => {
            const savedValue = saved.values[field.id];
            if (typeof savedValue === 'string') {
                values[field.id] = sanitizeValue(savedValue);
            }
        });
    }

    function persist() {
        storage.write({ date, weekday, theme, order, title, logoMode, logoSize, logoCustomPx, logoBorderMode, logoBorderColor, values });
    }

    function init() {
        applyDefaults();
        customLogo = logoStore.read();
        restore();
    }

    function isDefault() {
        return weekday === DEFAULT_WEEKDAY &&
            date === getNextWeekdayIso(DEFAULT_WEEKDAY) &&
            order.every((id, index) => id === DEFAULT_ORDER[index]) &&
            effectiveTitle(title) === DEFAULT_TITLE &&
            logoMode === LOGO_MODES.THEME &&
            logoBorderMode === BORDER_MODES.THEME &&
            resolveLogoPx() === LOGO_SIZES[DEFAULT_LOGO_SIZE].px &&
            FIELDS.every(field => values[field.id] === '');
    }

    function snapshot() {
        return {
            date,
            theme,
            order: [...order],
            title: effectiveTitle(title),
            logo: logoMode === LOGO_MODES.CUSTOM && customLogo ? customLogo.id : null,
            logoSize,
            logoPx: resolveLogoPx(),
            logoBorder: resolveLogoBorder(),
            values: { ...values }
        };
    }

    function setValue(id, raw) {
        values[id] = sanitizeValue(raw);
        persist();
        return values[id];
    }

    function setDate(iso) {
        if (!isValidIsoDate(iso)) return false;
        date = iso;
        persist();
        return true;
    }

    function getWeekday() {
        return weekday;
    }

    function setWeekday(value) {
        if (!isValidWeekday(value)) return false;
        weekday = value;
        date = getNextWeekdayIso(weekday);
        persist();
        return true;
    }

    function refreshDate() {
        if (!isPastDate(date)) return false;
        date = getNextWeekdayIso(weekday);
        persist();
        return true;
    }

    function setTheme(name) {
        if (!isValidTheme(name)) return false;
        theme = name;
        persist();
        return true;
    }

    function getTitle() {
        return title;
    }

    function setTitle(raw) {
        title = sanitizeTitle(raw);
        persist();
        return title;
    }

    function getLogo() {
        return {
            mode: logoMode,
            custom: customLogo ? { ...customLogo } : null
        };
    }

    function setCustomLogo(dataUrl) {
        if (!logoStore.isValidDataUrl(dataUrl)) return { ok: false, stored: false };
        const stored = logoStore.write(dataUrl);
        customLogo = { dataUrl, id: logoStore.buildId(dataUrl) };
        dominantColor = null;
        logoMode = LOGO_MODES.CUSTOM;
        persist();
        return { ok: true, stored };
    }

    function clampLogoPx(value) {
        const rounded = Math.round(Number(value));
        if (!Number.isFinite(rounded)) return LOGO_SIZE_LIMITS.DEFAULT_CUSTOM_PX;
        return Math.min(LOGO_SIZE_LIMITS.MAX_PX, Math.max(LOGO_SIZE_LIMITS.MIN_PX, rounded));
    }

    function resolveLogoPx() {
        return logoSize === 'custom' ? logoCustomPx : LOGO_SIZES[logoSize].px;
    }

    function getLogoSize() {
        return { size: logoSize, px: resolveLogoPx() };
    }

    function setLogoSize(size, px) {
        if (!Object.hasOwn(LOGO_SIZES, size)) return false;
        if (size === 'custom') logoCustomPx = clampLogoPx(px ?? resolveLogoPx());
        logoSize = size;
        persist();
        return true;
    }

    function resolveLogoBorder() {
        if (logoBorderMode === BORDER_MODES.CUSTOM) return logoBorderColor;
        if (logoBorderMode === BORDER_MODES.DOMINANT && logoMode === LOGO_MODES.CUSTOM && customLogo) return dominantColor;
        return null;
    }

    function getLogoBorder() {
        return {
            mode: logoBorderMode,
            color: logoBorderColor,
            dominant: dominantColor,
            applied: resolveLogoBorder()
        };
    }

    function setLogoBorder(mode, color) {
        if (!Object.values(BORDER_MODES).includes(mode)) return false;
        if (mode === BORDER_MODES.DOMINANT && !customLogo) return false;
        if (color !== undefined) {
            if (!isValidBorderColor(color)) return false;
            logoBorderColor = color.toLowerCase();
        }
        logoBorderMode = mode;
        persist();
        return true;
    }

    async function detectDominantColor() {
        const target = customLogo;
        dominantColor = null;
        if (!target) return false;
        const detected = await logoColor.extractDominant(target.dataUrl);
        if (customLogo !== target) return false;
        dominantColor = detected;
        return detected !== null;
    }

    function useCustomLogo() {
        if (!customLogo) return false;
        logoMode = LOGO_MODES.CUSTOM;
        persist();
        return true;
    }

    function useThemeLogo() {
        logoMode = LOGO_MODES.THEME;
        persist();
        return true;
    }

    function discardCustomLogo() {
        customLogo = null;
        dominantColor = null;
        logoStore.clear();
        logoMode = LOGO_MODES.THEME;
        if (logoBorderMode === BORDER_MODES.DOMINANT) logoBorderMode = BORDER_MODES.THEME;
        persist();
    }

    function moveField(id, delta) {
        const from = order.indexOf(id);
        const to = from + delta;
        if (from < 0 || to < 0 || to >= order.length) return false;
        [order[from], order[to]] = [order[to], order[from]];
        persist();
        return true;
    }

    function exportData() {
        return {
            date,
            weekday,
            theme,
            order: [...order],
            title: effectiveTitle(title),
            logoSize,
            logoCustomPx,
            borderMode: logoBorderMode === BORDER_MODES.DOMINANT ? BORDER_MODES.THEME : logoBorderMode,
            borderColor: logoBorderColor,
            values: { ...values }
        };
    }

    function exportFullData() {
        return {
            ...exportData(),
            borderMode: logoBorderMode,
            logoMode,
            logo: customLogo ? customLogo.dataUrl : null
        };
    }

    function sanitizeImport(candidate) {
        if (!isPlainObject(candidate) || !isPlainObject(candidate.values)) return null;
        const carriesLogoFields = Object.hasOwn(candidate, 'logo');
        const hasLogo = carriesLogoFields && candidate.logo !== null;
        const validLogo = !carriesLogoFields || candidate.logo === null || logoStore.isValidDataUrl(candidate.logo);
        const validLogoMode = !carriesLogoFields || candidate.logoMode === LOGO_MODES.THEME || (candidate.logoMode === LOGO_MODES.CUSTOM && hasLogo);
        const validBorderMode = candidate.borderMode === BORDER_MODES.THEME ||
            candidate.borderMode === BORDER_MODES.CUSTOM ||
            (candidate.borderMode === BORDER_MODES.DOMINANT && hasLogo);
        const valid = validLogo &&
            validLogoMode &&
            isValidWeekday(candidate.weekday) &&
            isValidTheme(candidate.theme) &&
            isValidOrder(candidate.order) &&
            typeof candidate.title === 'string' &&
            Object.hasOwn(LOGO_SIZES, candidate.logoSize) &&
            Number.isFinite(candidate.logoCustomPx) &&
            validBorderMode &&
            isValidBorderColor(candidate.borderColor) &&
            FIELDS.every(field => typeof candidate.values[field.id] === 'string');
        if (!valid) return null;
        const keepsDate = typeof candidate.date === 'string' && isValidIsoDate(candidate.date) && !isPastDate(candidate.date);
        return {
            date: keepsDate ? candidate.date : getNextWeekdayIso(candidate.weekday),
            weekday: candidate.weekday,
            theme: candidate.theme,
            order: [...candidate.order],
            title: effectiveTitle(sanitizeTitle(candidate.title)),
            logoSize: candidate.logoSize,
            logoCustomPx: clampLogoPx(candidate.logoCustomPx),
            borderMode: candidate.borderMode,
            borderColor: candidate.borderColor.toLowerCase(),
            values: Object.fromEntries(FIELDS.map(field => [field.id, sanitizeValue(candidate.values[field.id])])),
            ...(carriesLogoFields ? { logoMode: candidate.logoMode, logo: candidate.logo } : {})
        };
    }

    function importLogo(clean) {
        dominantColor = null;
        if (clean.logo !== null) {
            logoStore.write(clean.logo);
            customLogo = { dataUrl: clean.logo, id: logoStore.buildId(clean.logo) };
        }
        logoMode = clean.logoMode;
    }

    function importData(candidate) {
        const clean = sanitizeImport(candidate);
        if (clean === null) return false;
        weekday = clean.weekday;
        date = clean.date;
        theme = clean.theme;
        order = [...clean.order];
        title = clean.title;
        logoSize = clean.logoSize;
        logoCustomPx = clean.logoCustomPx;
        logoBorderMode = clean.borderMode;
        logoBorderColor = clean.borderColor;
        FIELDS.forEach(field => {
            values[field.id] = clean.values[field.id];
        });
        if (Object.hasOwn(clean, 'logo')) importLogo(clean);
        persist();
        return true;
    }

    function reset() {
        applyDefaults();
        customLogo = null;
        dominantColor = null;
        logoStore.clear();
        persist();
    }

    ServiceProgram.programState = Object.freeze({ init, exportData, exportFullData, sanitizeImport, importData, snapshot, isDefault, setValue, setDate, getTitle, setTitle, getLogo, getLogoSize, setLogoSize, setCustomLogo, getLogoBorder, setLogoBorder, detectDominantColor, useCustomLogo, useThemeLogo, discardCustomLogo, LOGO_MODES, getWeekday, setWeekday, setTheme, moveField, refreshDate, reset });
})();
// Created by: @xorodev (CipherCoreDev). 2026