(() => {
    'use strict';

    const HASHES = Object.freeze({ edit: '#/edit', preview: '#/preview' });
    const LEGACY_PREVIEW_HASH = '#/vista-previa';
    const ORDER = ['edit', 'preview'];

    const DRAG_START_PX = 10;
    const DRAG_INTENT_RATIO = 1.2;
    const COMMIT_RATIO = 0.28;
    const COMMIT_VELOCITY_PX_PER_MS = 0.5;
    const MIN_FLICK_PX = 24;
    const EDGE_RESISTANCE = 0.28;
    const PANEL_GAP_PX = 16;
    const SETTLE_MS = 300;
    const SETTLE_SAFETY_MS = 120;
    const SWIPE_EDGE_GUARD_PX = 24;
    const SWIPE_IGNORED_TARGETS = 'input, textarea, select, [contenteditable="true"], [data-no-swipe]';
    const SIDE_BY_SIDE_QUERY = '(min-width: 1000px)';

    const app = document.getElementById('app');
    const tabs = [...document.querySelectorAll('[data-view-target]')];
    const scrollPositions = { edit: 0, preview: 0 };
    let current = 'edit';

    function viewFromHash() {
        const { hash } = window.location;
        return hash === HASHES.preview || hash === LEGACY_PREVIEW_HASH ? 'preview' : 'edit';
    }

    function show(view) {
        const changed = view !== current;
        if (changed) {
            scrollPositions[current] = window.scrollY;
            app.dataset.direction = ORDER.indexOf(view) > ORDER.indexOf(current) ? 'next' : 'prev';
            current = view;
        }
        app.dataset.view = view;
        tabs.forEach(tab => {
            const selected = tab.dataset.viewTarget === view;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
        if (changed) window.scrollTo(0, scrollPositions[view]);
    }

    function go(view) {
        if (view === current) return;
        show(view);
        try {
            window.location.hash = HASHES[view];
        } catch (error) {
            return;
        }
    }

    function handleKeydown(event) {
        const index = ORDER.indexOf(current);
        const target = {
            ArrowLeft: ORDER[(index + ORDER.length - 1) % ORDER.length],
            ArrowRight: ORDER[(index + 1) % ORDER.length],
            Home: ORDER[0],
            End: ORDER[ORDER.length - 1]
        }[event.key];
        if (!target) return;
        event.preventDefault();
        go(target);
        tabs.find(tab => tab.dataset.viewTarget === target).focus();
    }

    function scrollsHorizontally(element) {
        for (let node = element; node && node !== document.body; node = node.parentElement) {
            const { overflowX } = window.getComputedStyle(node);
            if ((overflowX === 'auto' || overflowX === 'scroll') && node.scrollWidth > node.clientWidth) return true;
        }
        return false;
    }

    function bindSwipe() {
        const sideBySide = window.matchMedia(SIDE_BY_SIDE_QUERY);
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const panels = {
            edit: document.getElementById('editor-panel'),
            preview: document.getElementById('preview-view')
        };
        let gesture = null;
        let settling = false;

        function applyTransforms() {
            const g = gesture;
            g.frame = null;
            const valid = g.dx * g.sign > 0;
            const x = valid ? g.dx : g.dx * EDGE_RESISTANCE;
            const incomingX = -g.sign * (g.width + PANEL_GAP_PX) + (valid ? g.dx : 0);
            g.outgoing.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
            g.incoming.style.transform = `translate3d(${incomingX.toFixed(1)}px, ${g.offsetY}px, 0)`;
        }

        function scheduleRender() {
            if (gesture.frame === null) gesture.frame = window.requestAnimationFrame(applyTransforms);
        }

        function beginDrag() {
            const target = ORDER.find(view => view !== current);
            const outgoing = panels[current];
            const incoming = panels[target];
            gesture.state = 'dragging';
            gesture.target = target;
            gesture.sign = ORDER.indexOf(target) > ORDER.indexOf(current) ? -1 : 1;
            gesture.outgoing = outgoing;
            gesture.incoming = incoming;
            gesture.width = outgoing.offsetWidth;
            gesture.offsetY = Math.round(window.scrollY - scrollPositions[target]);
            gesture.frame = null;
            incoming.classList.add('is-incoming');
            app.classList.add('is-dragging');
            applyTransforms();
        }

        function cleanup() {
            const { outgoing, incoming } = gesture;
            [outgoing, incoming].forEach(panel => panel.style.removeProperty('transform'));
            incoming.classList.remove('is-incoming');
            app.classList.remove('is-dragging', 'is-settling');
        }

        function finish(commit) {
            if (!gesture || gesture.finished) return;
            gesture.finished = true;
            window.clearTimeout(gesture.timer);
            const { target } = gesture;
            if (commit) {
                app.classList.add('no-panel-animation');
                cleanup();
                go(target);
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => app.classList.remove('no-panel-animation')));
            } else {
                cleanup();
            }
            gesture = null;
            settling = false;
        }

        function settle(commit) {
            const g = gesture;
            if (g.frame !== null) window.cancelAnimationFrame(g.frame);
            g.frame = null;
            settling = true;
            if (reducedMotion.matches) {
                finish(commit);
                return;
            }
            app.classList.add('is-settling');
            const outX = commit ? g.sign * (g.width + PANEL_GAP_PX) : 0;
            const inX = commit ? 0 : -g.sign * (g.width + PANEL_GAP_PX);
            g.outgoing.style.transform = `translate3d(${outX}px, 0, 0)`;
            g.incoming.style.transform = `translate3d(${inX}px, ${g.offsetY}px, 0)`;
            g.outgoing.addEventListener('transitionend', () => finish(commit), { once: true });
            g.timer = window.setTimeout(() => finish(commit), SETTLE_MS + SETTLE_SAFETY_MS);
        }

        document.addEventListener('touchstart', event => {
            if (settling) return;
            gesture = null;
            if (sideBySide.matches || event.touches.length !== 1) return;
            if (window.visualViewport && window.visualViewport.scale > 1.05) return;
            const touch = event.touches[0];
            if (touch.clientX < SWIPE_EDGE_GUARD_PX || touch.clientX > window.innerWidth - SWIPE_EDGE_GUARD_PX) return;
            const target = event.target instanceof Element ? event.target : null;
            if (target && (target.closest(SWIPE_IGNORED_TARGETS) || scrollsHorizontally(target))) return;
            gesture = {
                state: 'pending',
                x: touch.clientX,
                y: touch.clientY,
                dx: 0,
                lastX: touch.clientX,
                lastTime: event.timeStamp,
                velocity: 0
            };
        }, { passive: true });

        document.addEventListener('touchmove', event => {
            if (!gesture || settling) return;
            if (event.touches.length !== 1) {
                if (gesture.state === 'dragging') settle(false);
                else gesture = null;
                return;
            }
            const touch = event.touches[0];
            const dx = touch.clientX - gesture.x;
            const dy = touch.clientY - gesture.y;
            if (gesture.state === 'pending') {
                if (Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
                if (Math.abs(dx) <= Math.abs(dy) * DRAG_INTENT_RATIO) {
                    gesture = null;
                    return;
                }
                beginDrag();
            }
            const elapsed = event.timeStamp - gesture.lastTime;
            if (elapsed > 0) {
                const instant = (touch.clientX - gesture.lastX) / elapsed;
                gesture.velocity = gesture.velocity * 0.6 + instant * 0.4;
            }
            gesture.lastX = touch.clientX;
            gesture.lastTime = event.timeStamp;
            gesture.dx = dx;
            scheduleRender();
        }, { passive: true });

        document.addEventListener('touchend', event => {
            if (!gesture || settling) return;
            if (gesture.state !== 'dragging') {
                gesture = null;
                return;
            }
            const toward = gesture.dx * gesture.sign;
            const flick = gesture.velocity * gesture.sign > COMMIT_VELOCITY_PX_PER_MS && toward > MIN_FLICK_PX;
            settle(toward > gesture.width * COMMIT_RATIO || flick);
        }, { passive: true });

        document.addEventListener('touchcancel', () => {
            if (!gesture || settling) return;
            if (gesture.state === 'dragging') settle(false);
            else gesture = null;
        }, { passive: true });
    }

    function init() {
        tabs.forEach(tab => {
            tab.addEventListener('click', () => go(tab.dataset.viewTarget));
            tab.addEventListener('keydown', handleKeydown);
        });
        document.getElementById('btn-go-preview').addEventListener('click', () => go('preview'));
        window.addEventListener('hashchange', () => show(viewFromHash()));
        bindSwipe();
        show(viewFromHash());
    }

    ServiceProgram.viewSwitcher = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026