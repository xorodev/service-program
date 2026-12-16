(() => {
    'use strict';

    const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canAnimate = el => typeof el.animate === 'function' && !reducedQuery.matches;

    function flip(container, mutate) {
        const children = Array.from(container.children);
        if (!container.offsetParent || !children.length || reducedQuery.matches) {
            mutate();
            return;
        }
        const before = new Map(children.map(el => [el, el.getBoundingClientRect().top]));
        mutate();
        children.forEach(el => {
            if (!canAnimate(el)) return;
            const delta = before.get(el) - el.getBoundingClientRect().top;
            if (Math.abs(delta) < 1) return;
            el.animate(
                [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
                { duration: 340, easing: EASE }
            );
        });
    }

    function pop(el, { from = 0.94, duration = 360 } = {}) {
        if (!el || !canAnimate(el) || !el.offsetParent) return;
        el.animate(
            [
                { transform: `scale(${from})`, opacity: 0.7 },
                { transform: 'scale(1)', opacity: 1 }
            ],
            { duration, easing: EASE }
        );
    }

    ServiceProgram.motion = Object.freeze({ flip, pop });
})();
// Created by: @xorodev (CipherCoreDev). 2026