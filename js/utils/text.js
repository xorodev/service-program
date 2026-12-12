(() => {
    'use strict';

    const { MIN_VALUE_LENGTH, MAX_VALUE_LENGTH, PLACEHOLDER_TEXT, OMIT_VALUE } = ServiceProgram.programConfig;
    const DISALLOWED_CHARACTERS = /[^\p{L}\p{M}.,\s]/gu;

    function valueLength(value) {
        return Array.from(value).length;
    }

    function stripDisallowed(raw) {
        return String(raw).replace(DISALLOWED_CHARACTERS, '');
    }

    function filterTyping(raw) {
        return stripDisallowed(raw).replace(/\s+/g, ' ').replace(/^ /, '');
    }

    function sanitizeValue(raw) {
        return Array.from(filterTyping(raw).trim()).slice(0, MAX_VALUE_LENGTH).join('').trim();
    }

    function isValidValue(value) {
        return valueLength(value) >= MIN_VALUE_LENGTH;
    }

    function isOmitted(value) {
        return value === OMIT_VALUE;
    }

    function displayValue(value) {
        return isValidValue(value) ? value : PLACEHOLDER_TEXT;
    }

    ServiceProgram.textUtils = Object.freeze({ valueLength, stripDisallowed, filterTyping, sanitizeValue, isValidValue, isOmitted, displayValue });
})();
// Created by: @xorodev (CipherCoreDev). 2026