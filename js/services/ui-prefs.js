(() => {
    'use strict';

    const PREFERENCES_KEY = 'service-program:ui-v1';

    function read() {
        try {
            const saved = JSON.parse(window.localStorage.getItem(PREFERENCES_KEY));
            return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
        } catch (error) {
            return {};
        }
    }

    function set(key, value) {
        try {
            window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ...read(), [key]: value }));
        } catch (error) {
            console.warn('Interface preferences could not be stored:', error);
        }
    }

    function merge(patch) {
        try {
            window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ ...read(), ...patch }));
        } catch (error) {
            console.warn('Interface preferences could not be stored:', error);
        }
    }

    ServiceProgram.uiPrefs = Object.freeze({ read, set, merge });
})();
// Created by: @xorodev (CipherCoreDev). 2026