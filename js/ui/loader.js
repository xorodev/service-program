(() => {
    'use strict';

    const root = document.documentElement;
    const overlay = document.getElementById('app-loader');
    const revealCallbacks = [];

    const MIN_VISIBLE_MS = 500;
    const MAX_WAIT_MS = 5000;
    const FONT_WAIT_MS = 3000;
    const FADE_MS = 450;
    const TRICKLE_INTERVAL_MS = 140;
    const TRICKLE_CEILING = 0.9;
    const TRICKLE_RATE = 0.05;
    const EASING = 0.14;
    const SETTLE_THRESHOLD = 0.985;
    const FONT_FACES = ['700 16px Cinzel', '600 14px Montserrat', 'italic 400 14px "Playfair Display"'];
    const STAGES = Object.freeze({
        start: { target: 0.2, text: 'Preparando la página…' },
        dom: { target: 0.55, text: 'Cargando tipografías…' },
        fonts: { target: 0.8, text: 'Casi listo…' },
        done: { target: 1, text: '¡Listo!' }
    });

    if (!overlay) {
        ServiceProgram.loader = Object.freeze({ onReveal: callback => callback() });
        return;
    }

    const bar = overlay.querySelector('[role="progressbar"]');
    const label = overlay.querySelector('.app-loader-text');
    const percent = overlay.querySelector('.app-loader-percent');
    const startedAt = performance.now();

    let target = 0;
    let trickle = 0;
    let shown = 0;
    let finishing = false;
    let revealed = false;
    let frame = null;

    const ready = { dom: false, fonts: false, load: false };

    function setStage(stage) {
        target = Math.max(target, stage.target);
        label.textContent = stage.text;
    }

    function paint() {
        const value = Math.min(1, shown);
        overlay.style.setProperty('--loader-progress', value.toFixed(4));
        const rounded = Math.round(value * 100);
        percent.textContent = `${rounded}%`;
        bar.setAttribute('aria-valuenow', String(rounded));
    }

    function tick() {
        frame = null;
        shown += (Math.max(target, trickle) - shown) * EASING;
        if (Math.abs(target - shown) < 0.002 && target >= 1) shown = 1;
        paint();
        if (finishing && shown >= SETTLE_THRESHOLD) {
            reveal();
            return;
        }
        schedule();
    }

    function schedule() {
        if (frame === null) frame = requestAnimationFrame(tick);
    }

    function reveal() {
        if (revealed) return;
        revealed = true;
        shown = 1;
        paint();
        revealCallbacks.splice(0).forEach(callback => callback());
        requestAnimationFrame(() => {
            overlay.classList.add('is-done');
            window.setTimeout(() => {
                overlay.remove();
                root.classList.remove('is-loading');
            }, FADE_MS);
        });
    }

    function finish() {
        if (finishing) return;
        finishing = true;
        setStage(STAGES.done);
        schedule();
    }

    function tryFinish() {
        if (!ready.dom || !ready.fonts || !ready.load) return;
        const remaining = MIN_VISIBLE_MS - (performance.now() - startedAt);
        window.setTimeout(finish, Math.max(0, remaining));
    }

    function markReady(key, stage) {
        if (ready[key]) return;
        ready[key] = true;
        if (stage) setStage(stage);
        tryFinish();
    }

    function waitForFontStylesheet() {
        const link = document.querySelector('link[data-font-stylesheet]');
        if (!link || link.dataset.ready === '1') return Promise.resolve();
        return new Promise(resolve => {
            link.addEventListener('load', resolve, { once: true });
            link.addEventListener('error', resolve, { once: true });
        });
    }

    function waitForFonts() {
        const timeout = new Promise(resolve => window.setTimeout(resolve, FONT_WAIT_MS));
        const loading = waitForFontStylesheet().then(() => {
            if (!document.fonts || !document.fonts.load) return null;
            return Promise.allSettled(FONT_FACES.map(face => document.fonts.load(face)));
        });
        return Promise.race([loading, timeout]);
    }

    function onReveal(callback) {
        if (revealed) {
            callback();
            return;
        }
        revealCallbacks.push(callback);
    }

    setStage(STAGES.start);
    schedule();

    const trickleTimer = window.setInterval(() => {
        if (finishing) {
            window.clearInterval(trickleTimer);
            return;
        }
        trickle += (TRICKLE_CEILING - trickle) * TRICKLE_RATE;
        schedule();
    }, TRICKLE_INTERVAL_MS);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => markReady('dom', STAGES.dom), { once: true });
    } else {
        markReady('dom', STAGES.dom);
    }

    waitForFonts().then(() => markReady('fonts', STAGES.fonts));

    if (document.readyState === 'complete') {
        markReady('load');
    } else {
        window.addEventListener('load', () => markReady('load'), { once: true });
    }

    window.setTimeout(finish, MAX_WAIT_MS);

    ServiceProgram.loader = Object.freeze({ onReveal });
})();
// Created by: @xorodev (CipherCoreDev). 2026