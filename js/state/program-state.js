(() => {
    'use strict';

    const { FIELDS, DEFAULT_ORDER } = ServiceProgram.programConfig;
    const { sanitizeValue } = ServiceProgram.textUtils;
    const { DEFAULT_WEEKDAY, isValidIsoDate, isValidWeekday, isPastDate, getNextWeekdayIso } = ServiceProgram.dateUtils;
    const { DEFAULT_THEME, THEMES } = ServiceProgram.themeConfig;
    const { storage } = ServiceProgram;

    const values = {};
    let weekday = DEFAULT_WEEKDAY;
    let date = getNextWeekdayIso(weekday);
    let theme = DEFAULT_THEME;
    let order = [...DEFAULT_ORDER];

    function applyDefaults() {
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
        if (!isPlainObject(saved.values)) return;
        FIELDS.forEach(field => {
            const savedValue = saved.values[field.id];
            if (typeof savedValue === 'string') {
                values[field.id] = sanitizeValue(savedValue);
            }
        });
    }

    function persist() {
        storage.write({ date, weekday, theme, order, values });
    }

    function init() {
        applyDefaults();
        restore();
    }

    function isDefault() {
        return weekday === DEFAULT_WEEKDAY &&
            date === getNextWeekdayIso(DEFAULT_WEEKDAY) &&
            order.every((id, index) => id === DEFAULT_ORDER[index]) &&
            FIELDS.every(field => values[field.id] === '');
    }

    function snapshot() {
        return { date, theme, order: [...order], values: { ...values } };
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

    function moveField(id, delta) {
        const from = order.indexOf(id);
        const to = from + delta;
        if (from < 0 || to < 0 || to >= order.length) return false;
        [order[from], order[to]] = [order[to], order[from]];
        persist();
        return true;
    }

    function reset() {
        applyDefaults();
        persist();
    }

    ServiceProgram.programState = Object.freeze({ init, snapshot, isDefault, setValue, setDate, getWeekday, setWeekday, setTheme, moveField, refreshDate, reset });
})();
// Created by: @xorodev (CipherCoreDev). 2026