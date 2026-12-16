(() => {
    'use strict';

    const HASHES = Object.freeze({ config: '#/config', edit: '#/edit', preview: '#/preview' });
    const LEGACY_PREVIEW_HASH = '#/vista-previa';
    const ORDER = ['config', 'edit', 'preview'];
    const DEFAULT_VIEW = 'preview';
    const WIDE_SCROLL_KEY = 'wide';
    const SCROLL_SAVE_DELAY_MS = 200;

    const DRAG_START_PX = 10;
    const DRAG_INTENT_RATIO = 1.2;
    const DIRECTION_FLIP_PX = 8;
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

    const { uiPrefs } = ServiceProgram;
    const app = document.getElementById('app');
    const tabs = [...document.querySelectorAll('[data-view-target]')];
    const tabsBar = document.querySelector('.view-tabs');
    const sideBySide = window.matchMedia(SIDE_BY_SIDE_QUERY);
    const scrollPositions = { config: 0, edit: 0, preview: 0, [WIDE_SCROLL_KEY]: 0 };
    let current = DEFAULT_VIEW;
    let fallbackView = DEFAULT_VIEW;
    let saveTimer = null;
    let userInteracted = false;

    function readSavedState() {
        const saved = uiPrefs.read();
        const view = ORDER.includes(saved.view) ? saved.view : null;
        Object.keys(scrollPositions).forEach(key => {
            const value = saved.scroll?.[key];
            if (Number.isFinite(value) && value >= 0) scrollPositions[key] = value;
        });
        return view;
    }

    function viewFromHash() {
        const { hash } = window.location;
        if (hash === LEGACY_PREVIEW_HASH) return 'preview';
        return ORDER.find(view => HASHES[view] === hash) || null;
    }

    function scrollKey() {
        return sideBySide.matches ? WIDE_SCROLL_KEY : current;
    }

    function persist() {
        window.clearTimeout(saveTimer);
        saveTimer = null;
        uiPrefs.merge({ view: current, scroll: { ...scrollPositions } });
    }

    function recordScroll() {
        scrollPositions[scrollKey()] = Math.max(0, Math.round(window.scrollY));
        if (saveTimer === null) saveTimer = window.setTimeout(persist, SCROLL_SAVE_DELAY_MS);
    }

    function show(view) {
        const changed = view !== current;
        if (changed) {
            if (!sideBySide.matches) scrollPositions[current] = Math.round(window.scrollY);
            app.dataset.direction = ORDER.indexOf(view) > ORDER.indexOf(current) ? 'next' : 'prev';
            current = view;
        }
        app.dataset.view = view;
        tabs.forEach(tab => {
            const selected = tab.dataset.viewTarget === view;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
        if (changed) {
            window.scrollTo(0, scrollPositions[view]);
            persist();
        }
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
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const panels = {
            config: document.getElementById('settings-panel'),
            edit: document.getElementById('editor-panel'),
            preview: document.getElementById('preview-view')
        };
        let gesture = null;
        let settling = false;

        function applyTransforms() {
            const g = gesture;
            g.frame = null;
            const valid = g.target !== null && g.dx * g.sign > 0;
            const x = valid ? g.dx : g.dx * EDGE_RESISTANCE;
            g.outgoing.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
            if (g.incoming) {
                const incomingX = -g.sign * (g.width + PANEL_GAP_PX) + (valid ? g.dx : 0);
                g.incoming.style.transform = `translate3d(${incomingX.toFixed(1)}px, ${g.offsetY}px, 0)`;
            }
            const ratio = Math.min(Math.abs(g.dx) / (g.width + PANEL_GAP_PX), 1);
            setTabPosition(ORDER.indexOf(current) - (valid ? g.sign * ratio : 0));
        }

        function setTabPosition(position) {
            if (!tabsBar) return;
            tabsBar.style.setProperty('--tab-pos', position.toFixed(3));
            const lit = Math.round(position);
            if (lit !== gesture.lit) {
                gesture.lit = lit;
                tabs.forEach((tab, index) => tab.classList.toggle('is-lit', index === lit));
            }
        }

        function clearTabPosition() {
            if (!tabsBar) return;
            tabsBar.style.removeProperty('--tab-pos');
            tabsBar.classList.remove('is-dragging', 'is-settling');
            tabs.forEach(tab => tab.classList.remove('is-lit'));
        }

        function scheduleRender() {
            if (gesture.frame === null) gesture.frame = window.requestAnimationFrame(applyTransforms);
        }

        function bindTarget(sign) {
            const g = gesture;
            if (g.incoming) {
                g.incoming.style.removeProperty('transform');
                g.incoming.classList.remove('is-incoming');
            }
            g.sign = sign;
            g.target = ORDER[ORDER.indexOf(current) - sign] || null;
            g.incoming = g.target ? panels[g.target] : null;
            g.offsetY = g.target ? Math.round(window.scrollY - scrollPositions[g.target]) : 0;
            if (g.incoming) g.incoming.classList.add('is-incoming');
        }

        function beginDrag(dx) {
            gesture.state = 'dragging';
            gesture.outgoing = panels[current];
            gesture.incoming = null;
            gesture.width = gesture.outgoing.offsetWidth;
            gesture.frame = null;
            gesture.lit = -1;
            app.classList.add('is-dragging');
            tabsBar?.classList.add('is-dragging');
            bindTarget(dx < 0 ? -1 : 1);
            applyTransforms();
        }

        function cleanup() {
            const { outgoing, incoming } = gesture;
            outgoing.style.removeProperty('transform');
            if (incoming) {
                incoming.style.removeProperty('transform');
                incoming.classList.remove('is-incoming');
            }
            app.classList.remove('is-dragging', 'is-settling');
        }

        function finish(commit) {
            if (!gesture || gesture.finished) return;
            gesture.finished = true;
            window.clearTimeout(gesture.timer);
            const { target } = gesture;
            if (commit && target) {
                app.classList.add('no-panel-animation');
                cleanup();
                go(target);
                clearTabPosition();
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => app.classList.remove('no-panel-animation')));
            } else {
                cleanup();
                clearTabPosition();
            }
            gesture = null;
            settling = false;
        }

        function settle(wantsCommit) {
            const g = gesture;
            const commit = wantsCommit && g.target !== null;
            if (g.frame !== null) window.cancelAnimationFrame(g.frame);
            g.frame = null;
            settling = true;
            if (reducedMotion.matches) {
                finish(commit);
                return;
            }
            app.classList.add('is-settling');
            tabsBar?.classList.add('is-settling');
            setTabPosition(ORDER.indexOf(current) - (commit ? g.sign : 0));
            const outX = commit ? g.sign * (g.width + PANEL_GAP_PX) : 0;
            const inX = commit ? 0 : -g.sign * (g.width + PANEL_GAP_PX);
            g.outgoing.style.transform = `translate3d(${outX}px, 0, 0)`;
            if (g.incoming) g.incoming.style.transform = `translate3d(${inX}px, ${g.offsetY}px, 0)`;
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
                beginDrag(dx);
            } else if (Math.abs(dx) > DIRECTION_FLIP_PX && (dx < 0 ? -1 : 1) !== gesture.sign) {
                bindTarget(dx < 0 ? -1 : 1);
            }
            const elapsed = event.timeStamp - gesture.lastTime;
            if (elapsed > 0) {
                const instant = (touch.clientX - gesture.lastX) / elapsed;
                gesture.velocity = gesture.velocity * 0.6 + instant * 0.4;
            }
            gesture.lastX = touch.clientX;
            gesture.lastTime = event.timeStamp;
            gesture.dx = dx;
            if (event.cancelable) event.preventDefault();
            scheduleRender();
        }, { passive: false });

        document.addEventListener('touchend', () => {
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

    function restoreScroll() {
        if (!userInteracted) window.scrollTo(0, scrollPositions[scrollKey()]);
    }

    function bindPersistence() {
        window.addEventListener('scroll', recordScroll, { passive: true });
        ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(type => {
            window.addEventListener(type, () => {
                userInteracted = true;
            }, { once: true, passive: true, capture: true });
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') persist();
        });
        window.addEventListener('pagehide', persist);
        if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
        restoreScroll();
        if (document.readyState !== 'complete') window.addEventListener('load', restoreScroll, { once: true });
        if (document.fonts) document.fonts.ready.then(restoreScroll);
        ServiceProgram.loader?.onReveal?.(restoreScroll);
    }

    function init() {
        tabs.forEach(tab => {
            tab.addEventListener('click', () => go(tab.dataset.viewTarget));
            tab.addEventListener('keydown', handleKeydown);
        });
        document.getElementById('btn-go-preview').addEventListener('click', () => go('preview'));
        document.getElementById('btn-go-edit').addEventListener('click', () => go('edit'));
        window.addEventListener('hashchange', () => show(viewFromHash() || fallbackView));
        bindSwipe();
        fallbackView = readSavedState() || DEFAULT_VIEW;
        current = viewFromHash() || fallbackView;
        show(current);
        bindPersistence();
    }

    ServiceProgram.viewSwitcher = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026