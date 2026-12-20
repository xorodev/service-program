(() => {
    'use strict';

    const { FIELDS, MIN_VALUE_LENGTH, MAX_VALUE_LENGTH, PLACEHOLDER_TEXT, PRESET_LABELS } = ServiceProgram.programConfig;
    const { sanitizeValue, valueLength, stripDisallowed, filterTyping, isOmitted } = ServiceProgram.textUtils;

    const INPUT_CLASS = 'w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-all';
    const HINT_CLASS = 'mt-1 text-[11px] text-slate-400';
    const HINT_ERROR_CLASS = 'mt-1 text-[11px] text-red-400';
    const MOVE_BUTTON_CLASS = 'inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 border border-slate-600 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-slate-700';
    const MOVE_ICONS = Object.freeze({
        up: '<path d="M6 15l6-6 6 6"></path>',
        down: '<path d="M6 9l6 6 6-6"></path>'
    });
    const FLASH_CLASS = 'order-flash';
    const LOCKED_MESSAGE = 'Opción activa. Quítela para escribir un nombre.';
    const OMITTED_MESSAGE = 'Este apartado no saldrá en la imagen.';
    const SYMBOLS_MESSAGE = 'Solo se permiten letras, puntos y comas.';
    const NOTICE_DURATION_MS = 2200;

    const dateInput = document.getElementById('date-input');
    const weekdaySelect = document.getElementById('weekday-select');
    const fieldsContainer = document.getElementById('editor-fields');
    const resetButton = document.getElementById('btn-reset');
    const controls = new Map();

    function renderHint(control) {
        const { input, hint, body } = control;
        const current = sanitizeValue(input.value);
        const lockedPreset = control.locked
            ? control.presets.find(({ preset }) => preset === current)
            : undefined;
        control.locked = Boolean(lockedPreset);

        input.disabled = control.locked;
        body.classList.toggle('has-selection', control.locked);
        control.presets.forEach(({ button, preset }) => {
            button.setAttribute('aria-pressed', String(lockedPreset !== undefined && lockedPreset.preset === preset));
        });

        const length = valueLength(current);
        const tooShort = length < MIN_VALUE_LENGTH;
        const invalid = tooShort && length > 0 && !control.locked;
        if (isOmitted(current)) {
            hint.textContent = OMITTED_MESSAGE;
        } else if (control.locked) {
            hint.textContent = LOCKED_MESSAGE;
        } else {
            hint.textContent = tooShort
                ? `Mínimo: ${MIN_VALUE_LENGTH} caracteres (${length}/${MAX_VALUE_LENGTH}).`
                : `${length}/${MAX_VALUE_LENGTH}`;
        }
        hint.className = invalid ? HINT_ERROR_CLASS : HINT_CLASS;
        input.setAttribute('aria-invalid', String(invalid));
        input.classList.toggle('border-red-500', invalid);
        input.classList.toggle('border-slate-700', !invalid);
    }

    function showSymbolsNotice(control) {
        clearTimeout(control.noticeTimer);
        control.hint.textContent = SYMBOLS_MESSAGE;
        control.hint.className = HINT_ERROR_CLASS;
        control.noticeTimer = setTimeout(() => renderHint(control), NOTICE_DURATION_MS);
    }

    function applyTypingFilter(control) {
        const { input } = control;
        const raw = input.value;
        const filtered = Array.from(filterTyping(raw)).slice(0, MAX_VALUE_LENGTH).join('');
        if (filtered === raw) return false;
        const caret = input.selectionStart ?? raw.length;
        const position = Math.min(filterTyping(raw.slice(0, caret)).length, filtered.length);
        input.value = filtered;
        input.setSelectionRange(position, position);
        return stripDisallowed(raw).length !== raw.length;
    }

    function createMoveButton(direction, field, onMove) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = MOVE_BUTTON_CLASS;
        button.title = direction === 'up' ? 'Subir' : 'Bajar';
        button.setAttribute('aria-label', `${direction === 'up' ? 'Subir' : 'Bajar'} ${field.label}`);
        button.innerHTML = `<svg class="icon w-3.5 h-3.5" viewBox="0 0 24 24">${MOVE_ICONS[direction]}</svg>`;
        button.addEventListener('click', () => onMove(field.id, direction === 'up' ? -1 : 1));
        return button;
    }

    function createPresets(field, control, onValueChange) {
        const wrap = document.createElement('div');
        wrap.className = 'preset-wrap';

        const inner = document.createElement('div');
        inner.className = 'preset-inner';

        const list = document.createElement('div');
        list.className = 'preset-list';
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', `Opciones rápidas para ${field.label}`);

        control.presets = field.presets.map(preset => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'preset-btn';
            button.textContent = PRESET_LABELS[preset] ?? preset;
            button.setAttribute('aria-pressed', 'false');
            button.addEventListener('mousedown', event => event.preventDefault());
            button.addEventListener('click', () => {
                const selected = control.locked && sanitizeValue(control.input.value) === preset;
                control.input.value = selected ? '' : preset;
                control.locked = !selected;
                clearTimeout(control.noticeTimer);
                renderHint(control);
                onValueChange(field.id, control.input.value);
                if (selected) {
                    control.input.focus();
                } else if (window.matchMedia('(pointer: coarse)').matches) {
                    control.input.blur();
                }
            });
            list.append(button);
            return { button, preset };
        });

        inner.append(list);
        wrap.append(inner);
        return wrap;
    }

    function createField(field, onValueChange, onMove) {
        const inputId = `field-${field.id}`;
        const hintId = `hint-${field.id}`;

        const wrapper = document.createElement('div');
        wrapper.className = 'editor-field';

        const header = document.createElement('div');
        header.className = 'flex items-center justify-between gap-2 mb-1';

        const label = document.createElement('label');
        label.htmlFor = inputId;
        label.className = 'text-xs font-semibold text-slate-300';
        label.textContent = `${field.label}:`;

        const up = createMoveButton('up', field, onMove);
        const down = createMoveButton('down', field, onMove);
        const moveGroup = document.createElement('div');
        moveGroup.className = 'flex items-center gap-1 shrink-0';
        moveGroup.setAttribute('role', 'group');
        moveGroup.setAttribute('aria-label', `Posición de ${field.label}`);
        moveGroup.append(up, down);
        header.append(label, moveGroup);

        const input = document.createElement('input');
        input.type = 'text';
        input.id = inputId;
        input.className = INPUT_CLASS;
        input.placeholder = PLACEHOLDER_TEXT;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('aria-describedby', hintId);

        const hint = document.createElement('p');
        hint.id = hintId;

        const body = document.createElement('div');
        body.className = 'field-body';

        const control = { wrapper, body, input, hint, up, down, presets: [], locked: false, noticeTimer: null };
        const handleTyping = () => {
            const removedSymbols = applyTypingFilter(control);
            renderHint(control);
            if (removedSymbols) showSymbolsNotice(control);
            onValueChange(field.id, input.value);
        };
        input.addEventListener('input', event => {
            if (event.isComposing) {
                renderHint(control);
                onValueChange(field.id, input.value);
                return;
            }
            handleTyping();
        });
        input.addEventListener('compositionend', handleTyping);

        body.append(input, createPresets(field, control, onValueChange), hint);
        wrapper.append(header, body);
        controls.set(field.id, control);
        renderHint(control);
        return wrapper;
    }

    function renderOrder(order, movedId, delta) {
        ServiceProgram.motion.flip(fieldsContainer, () => fieldsContainer.append(...order.map(id => controls.get(id).wrapper)));
        order.forEach((id, index) => {
            const { up, down } = controls.get(id);
            up.disabled = index === 0;
            down.disabled = index === order.length - 1;
        });
        if (!movedId) return;
        const moved = controls.get(movedId);
        const preferred = delta < 0 ? moved.up : moved.down;
        const alternative = delta < 0 ? moved.down : moved.up;
        (preferred.disabled ? alternative : preferred).focus({ preventScroll: true });
        moved.input.classList.remove(FLASH_CLASS);
        void moved.input.offsetWidth;
        moved.input.classList.add(FLASH_CLASS);
    }

    function renderDate(iso) {
        dateInput.value = iso;
    }

    function renderWeekday(weekday) {
        weekdaySelect.value = String(weekday);
    }

    function sync(snapshot, weekday) {
        renderOrder(snapshot.order);
        dateInput.value = snapshot.date;
        if (weekday !== undefined) renderWeekday(weekday);
        FIELDS.forEach(field => {
            const control = controls.get(field.id);
            control.input.value = snapshot.values[field.id];
            control.locked = control.presets.some(({ preset }) => preset === snapshot.values[field.id]);
            renderHint(control);
        });
    }

    function init({ getSnapshot, getWeekday, onValueChange, onDateChange, onWeekdayChange, onMove, onReset }) {
        fieldsContainer.replaceChildren(...FIELDS.map(field => createField(field, onValueChange, onMove)));
        dateInput.addEventListener('input', () => {
            if (dateInput.value) onDateChange(dateInput.value);
        });
        dateInput.addEventListener('blur', () => {
            dateInput.value = getSnapshot().date;
        });
        weekdaySelect.addEventListener('change', () => onWeekdayChange(Number(weekdaySelect.value)));
        resetButton.addEventListener('click', onReset);
        sync(getSnapshot(), getWeekday());
    }

    ServiceProgram.editor = Object.freeze({ init, sync, renderDate, renderWeekday, renderOrder });
})();
// Created by: @xorodev (CipherCoreDev). 2026