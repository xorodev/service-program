(() => {
    'use strict';

    const { MIN_VALUE_LENGTH, MAX_VALUE_LENGTH, PLACEHOLDER_TEXT, OMIT_VALUE, PENDING_VALUE, MIN_TITLE_LENGTH, MAX_TITLE_LENGTH, DEFAULT_TITLE } = ServiceProgram.programConfig;
    const DISALLOWED_CHARACTERS = /[^\p{L}\p{M}.,\s]/gu;
    const INVISIBLE_CONTROLS = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu;
    const EMOJI_JOINERS = /[\u200D\u{E0020}-\u{E007F}]/u;
    const segmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;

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
        if (String(raw).trim() === PENDING_VALUE) return PENDING_VALUE;
        return Array.from(filterTyping(raw).trim()).slice(0, MAX_VALUE_LENGTH).join('').trim();
    }

    function isValidValue(value) {
        return valueLength(value) >= MIN_VALUE_LENGTH;
    }

    function splitGraphemes(text) {
        return segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
    }

    function titleLength(value) {
        return splitGraphemes(value).length;
    }

    function filterTitleTyping(raw) {
        return String(raw)
            .replace(INVISIBLE_CONTROLS, character => (EMOJI_JOINERS.test(character) ? character : ''))
            .replace(/\s+/g, ' ')
            .replace(/^ /, '');
    }

    function clampTitle(text) {
        return splitGraphemes(text).slice(0, MAX_TITLE_LENGTH).join('');
    }

    function sanitizeTitle(raw) {
        return clampTitle(filterTitleTyping(raw).trim()).trim();
    }

    function isValidTitle(value) {
        return titleLength(value) >= MIN_TITLE_LENGTH;
    }

    function effectiveTitle(value) {
        return isValidTitle(value) ? value : DEFAULT_TITLE;
    }

    function isOmitted(value) {
        return value === OMIT_VALUE;
    }

    function isPending(value) {
        return value === PENDING_VALUE;
    }

    function displayValue(value) {
        return isValidValue(value) ? value : PLACEHOLDER_TEXT;
    }

    ServiceProgram.textUtils = Object.freeze({ valueLength, stripDisallowed, filterTyping, sanitizeValue, isValidValue, isOmitted, isPending, displayValue, splitGraphemes, titleLength, filterTitleTyping, clampTitle, sanitizeTitle, isValidTitle, effectiveTitle });
})();
// Created by: @xorodev (CipherCoreDev). 2026