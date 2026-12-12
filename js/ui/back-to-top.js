(() => {
    'use strict';

    const SHOW_AFTER_PX = 480;

    function createButton() {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'btn-back-to-top';
        button.className = 'back-to-top';
        button.setAttribute('aria-label', 'Volver arriba');
        button.title = 'Volver arriba';
        button.innerHTML = '<svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg>';
        return button;
    }

    function init() {
        const button = createButton();
        document.body.append(button);

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = null;

        const update = () => {
            frame = null;
            button.classList.toggle('is-visible', window.scrollY > SHOW_AFTER_PX);
        };

        const schedule = () => {
            if (frame === null) frame = window.requestAnimationFrame(update);
        };

        button.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
        });
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        update();
    }

    ServiceProgram.backToTop = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026