(() => {
    'use strict';

    const { DEFAULT_TITLE, MIN_TITLE_LENGTH, MAX_TITLE_LENGTH } = ServiceProgram.programConfig;
    const { filterTitleTyping, clampTitle, sanitizeTitle, titleLength } = ServiceProgram.textUtils;

    const HINT_CLASS = 'mt-1 text-[11px] text-slate-400';
    const HINT_ERROR_CLASS = 'mt-1 text-[11px] text-red-400';
    const LIMIT_MESSAGE = `Llegó al máximo de ${MAX_TITLE_LENGTH} caracteres.`;
    const NOTICE_DURATION_MS = 2200;

    const input = document.getElementById('title-input');
    const hint = document.getElementById('title-hint');
    const resetButton = document.getElementById('btn-reset-title');
    let noticeTimer = null;
    let composing = false;
    let lastValid = DEFAULT_TITLE;

    function remember() {
        const clean = sanitizeTitle(input.value);
        if (titleLength(clean) >= MIN_TITLE_LENGTH) lastValid = clean;
    }

    function renderHint() {
        const clean = sanitizeTitle(input.value);
        const length = titleLength(clean);
        const tooShort = length < MIN_TITLE_LENGTH;
        if (length === 0) {
            hint.textContent = `Vacío: Se usará el título original «${DEFAULT_TITLE}».`;
        } else if (tooShort) {
            hint.textContent = `Mínimo: ${MIN_TITLE_LENGTH} caracteres (${length}/${MAX_TITLE_LENGTH}). Mientras tanto se utiliza «${DEFAULT_TITLE}».`;
        } else {
            hint.textContent = `${length}/${MAX_TITLE_LENGTH}`;
        }
        const invalid = tooShort;
        hint.className = invalid && length > 0 ? HINT_ERROR_CLASS : HINT_CLASS;
        input.setAttribute('aria-invalid', String(invalid && length > 0));
        input.classList.toggle('border-red-500', invalid && length > 0);
        input.classList.toggle('border-slate-700', !(invalid && length > 0));
        resetButton.disabled = clean === DEFAULT_TITLE;
    }

    function showLimitNotice() {
        clearTimeout(noticeTimer);
        hint.textContent = LIMIT_MESSAGE;
        hint.className = HINT_ERROR_CLASS;
        noticeTimer = setTimeout(renderHint, NOTICE_DURATION_MS);
    }

    function applyTypingFilter() {
        const raw = input.value;
        const filtered = clampTitle(filterTitleTyping(raw));
        if (filtered === raw) return false;
        const caret = input.selectionStart ?? raw.length;
        const position = Math.min(filterTitleTyping(raw.slice(0, caret)).length, filtered.length);
        input.value = filtered;
        input.setSelectionRange(position, position);
        return titleLength(filterTitleTyping(raw)) > MAX_TITLE_LENGTH;
    }

    function sync(title) {
        input.value = title;
        remember();
        clearTimeout(noticeTimer);
        renderHint();
    }

    function init({ getTitle, onChange, onReset }) {
        const handleTyping = () => {
            const reachedLimit = applyTypingFilter();
            remember();
            renderHint();
            if (reachedLimit) showLimitNotice();
            onChange(input.value);
        };
        input.addEventListener('compositionstart', () => {
            composing = true;
        });
        input.addEventListener('compositionend', () => {
            composing = false;
            handleTyping();
        });
        input.addEventListener('input', event => {
            if (event.isComposing || composing) {
                remember();
                renderHint();
                onChange(input.value);
                return;
            }
            handleTyping();
        });
        input.addEventListener('blur', () => {
            const clean = sanitizeTitle(input.value);
            input.value = titleLength(clean) >= MIN_TITLE_LENGTH ? clean : lastValid;
            clearTimeout(noticeTimer);
            renderHint();
            onChange(input.value);
        });
        resetButton.addEventListener('click', onReset);
        sync(getTitle());
    }

    ServiceProgram.titleEditor = Object.freeze({ init, sync });
})();
// Created by: @xorodev (CipherCoreDev). 2026