(() => {
    'use strict';

    const SHOW_DELAY_MS = 150;
    const active = new WeakSet();

    async function run(button, task) {
        if (!button) return task();
        if (active.has(button)) return undefined;
        active.add(button);
        const timer = setTimeout(() => {
            button.dataset.pending = '';
            button.setAttribute('aria-busy', 'true');
        }, SHOW_DELAY_MS);
        try {
            return await task();
        } finally {
            clearTimeout(timer);
            active.delete(button);
            delete button.dataset.pending;
            button.removeAttribute('aria-busy');
        }
    }

    function isPending(button) {
        return Boolean(button) && active.has(button);
    }

    ServiceProgram.pending = Object.freeze({ run, isPending });
})();
// Created by: @xorodev (CipherCoreDev). 2026