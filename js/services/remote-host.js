(() => {
    'use strict';

    const MIRROR_CANVAS_MAX_WIDTH = 480;
    const MIRROR_CANVAS_QUALITY = 0.6;
    const INPUT_EVENTS = Object.freeze(['input', 'change']);
    const MAX_SCROLL_NODES = 40;
    const MAX_SCROLL_DELTA = 20000;
    const SWIPE_TABS_SELECTOR = '[data-view-target]';
    const IGNORED_MIRROR_SELECTOR = '.remote-banner, #remote-dialog, #remote-confirm';
    const MIRROR_STYLE = 'dialog[open]{position:fixed!important;inset:0!important;margin:auto!important;z-index:2147483000!important}html:has(dialog[open])::after{content:"";position:fixed;inset:0;z-index:2147482999;background:rgba(2,6,23,.75)}';

    function resolveNode(path) {
        if (!Array.isArray(path)) return null;
        let node = document.documentElement;
        for (const index of path) {
            node = node && Number.isInteger(index) ? node.children[index] : null;
        }
        return node || null;
    }

    function hashText(text) {
        let hash = 5381;
        for (let index = 0; index < text.length; index += 1) {
            hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0;
        }
        return String(hash);
    }

    function canvasPicture(canvas) {
        const picture = document.createElement('img');
        picture.className = canvas.className;
        picture.setAttribute('style', canvas.getAttribute('style') || '');
        picture.setAttribute('width', canvas.getAttribute('width') || '');
        picture.setAttribute('height', canvas.getAttribute('height') || '');
        if (!canvas.width || !canvas.height) return picture;
        try {
            const scale = Math.min(1, MIRROR_CANVAS_MAX_WIDTH / canvas.width);
            const copy = document.createElement('canvas');
            copy.width = Math.max(1, Math.round(canvas.width * scale));
            copy.height = Math.max(1, Math.round(canvas.height * scale));
            const context = copy.getContext('2d');
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, copy.width, copy.height);
            context.drawImage(canvas, 0, 0, copy.width, copy.height);
            picture.src = copy.toDataURL('image/jpeg', MIRROR_CANVAS_QUALITY);
        } catch (error) {
            picture.removeAttribute('src');
        }
        return picture;
    }

    function copyControlState(source, clone) {
        const sources = source.querySelectorAll('input, textarea, select');
        clone.querySelectorAll('input, textarea, select').forEach((control, index) => {
            const original = sources[index];
            if (control.tagName === 'TEXTAREA') control.textContent = original.value;
            else if (control.tagName === 'SELECT') [...control.options].forEach((option, position) => option.toggleAttribute('selected', original.options[position].selected));
            else if (original.type === 'checkbox' || original.type === 'radio') control.toggleAttribute('checked', original.checked);
            else if (original.type !== 'file' && original.type !== 'password') control.setAttribute('value', original.value);
        });
    }

    function pathOf(node) {
        const path = [];
        let current = node;
        while (current && current !== document.documentElement) {
            const parent = current.parentElement;
            if (!parent) return null;
            path.unshift(Array.prototype.indexOf.call(parent.children, current));
            current = parent;
        }
        return current ? path : null;
    }

    function scrollState() {
        const scroller = document.scrollingElement || document.documentElement;
        const nodes = [];
        const all = document.body ? document.body.querySelectorAll('*') : [];
        for (const node of all) {
            if (nodes.length >= MAX_SCROLL_NODES) break;
            if (!node.scrollTop && !node.scrollLeft) continue;
            const path = pathOf(node);
            if (path) nodes.push({ path, x: Math.round(node.scrollLeft), y: Math.round(node.scrollTop) });
        }
        return { x: Math.round(scroller.scrollLeft), y: Math.round(scroller.scrollTop), nodes };
    }

    function mirror(previousHash) {
        const root = document.documentElement;
        const clone = root.cloneNode(true);
        clone.querySelectorAll(IGNORED_MIRROR_SELECTOR).forEach(node => node.remove());
        const style = document.createElement('style');
        style.textContent = MIRROR_STYLE;
        (clone.querySelector('head') || clone).append(style);
        const canvases = root.querySelectorAll('canvas');
        clone.querySelectorAll('canvas').forEach((canvas, index) => canvas.replaceWith(canvasPicture(canvases[index])));
        clone.querySelectorAll('script').forEach(script => script.replaceWith(document.createElement('template')));
        clone.querySelectorAll('*').forEach(node => {
            Array.from(node.attributes).forEach(attribute => {
                if (/^on/i.test(attribute.name)) node.removeAttribute(attribute.name);
            });
        });
        clone.querySelectorAll('noscript').forEach(node => {
            node.textContent = '';
        });
        copyControlState(root, clone);
        const html = `<!doctype html>${clone.outerHTML}`;
        const hash = hashText(html);
        const scroll = scrollState();
        const size = { width: window.innerWidth, height: window.innerHeight };
        if (hash === previousHash) return { same: true, hash, scroll, ...size };
        return { same: false, hash, html, scroll, ...size };
    }

    function scrollTo(path, x, y) {
        const target = path === null || path === undefined ? (document.scrollingElement || document.documentElement) : resolveNode(path);
        if (!target) throw new Error('missing-node');
        const left = Number.isFinite(x) ? x : target.scrollLeft;
        const top = Number.isFinite(y) ? y : target.scrollTop;
        if (target === document.scrollingElement || target === document.documentElement) window.scrollTo({ left, top, behavior: 'instant' });
        else target.scrollTo({ left, top, behavior: 'instant' });
        return true;
    }

    function wheel(path, deltaX, deltaY) {
        const dx = Math.max(-MAX_SCROLL_DELTA, Math.min(MAX_SCROLL_DELTA, Number(deltaX) || 0));
        const dy = Math.max(-MAX_SCROLL_DELTA, Math.min(MAX_SCROLL_DELTA, Number(deltaY) || 0));
        for (let node = resolveNode(path); node && node !== document.documentElement && node !== document.body; node = node.parentElement) {
            const style = getComputedStyle(node);
            const canY = /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight;
            const canX = /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth;
            if (!canX && !canY) continue;
            node.scrollBy({ left: canX ? dx : 0, top: canY ? dy : 0, behavior: 'instant' });
            return true;
        }
        window.scrollBy({ left: dx, top: dy, behavior: 'instant' });
        return true;
    }

    function key(path, eventKey, code, modifiers = {}) {
        const target = resolveNode(path) || document.activeElement || document.body;
        const init = { key: String(eventKey), code: String(code || ''), bubbles: true, cancelable: true, ctrlKey: Boolean(modifiers.ctrl), shiftKey: Boolean(modifiers.shift), altKey: Boolean(modifiers.alt), metaKey: Boolean(modifiers.meta) };
        const allowed = target.dispatchEvent(new KeyboardEvent('keydown', init));
        if (allowed) {
            if (eventKey === 'Escape') {
                const dialogs = document.querySelectorAll('dialog[open]:not(#remote-dialog):not(#remote-confirm)');
                const top = dialogs[dialogs.length - 1];
                if (top && top.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close();
            } else if ((eventKey === 'Enter' || eventKey === ' ') && target.matches && target.matches('button, [role="button"], [role="tab"], a[href], summary')) {
                target.click();
            }
        }
        target.dispatchEvent(new KeyboardEvent('keyup', init));
        return true;
    }

    function swipe(direction) {
        const tabs = [...document.querySelectorAll(SWIPE_TABS_SELECTOR)].filter(tab => tab.offsetParent !== null);
        const index = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
        const next = tabs[index + (direction === 'left' ? 1 : -1)];
        if (!next) return false;
        next.click();
        return true;
    }

    function click(path) {
        const node = resolveNode(path);
        if (!node) throw new Error('missing-node');
        if (typeof node.click === 'function') node.click();
        else node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        return true;
    }

    function input(path, value, checked) {
        const node = resolveNode(path);
        if (!node) throw new Error('missing-node');
        if (node.type === 'checkbox' || node.type === 'radio') node.checked = Boolean(checked);
        else node.value = String(value);
        INPUT_EVENTS.forEach(type => node.dispatchEvent(new Event(type, { bubbles: true })));
        return true;
    }

    async function exec(code) {
        const run = new Function('ServiceProgram', `return (${code});`);
        const value = await run(ServiceProgram);
        return value === undefined ? null : JSON.parse(JSON.stringify(value));
    }

    async function handle(op, args = {}) {
        if (op === 'ping') return true;
        if (op === 'exec') return exec(args.code);
        if (op === 'mirror') return mirror(args.hash);
        if (op === 'click') return click(args.path);
        if (op === 'input') return input(args.path, args.value, args.checked);
        if (op === 'scroll') return scrollTo(args.path, args.x, args.y);
        if (op === 'wheel') return wheel(args.path, args.dx, args.dy);
        if (op === 'key') return key(args.path, args.key, args.code, args.modifiers);
        if (op === 'swipe') return swipe(args.direction);
        throw new Error('unknown-op');
    }

    ServiceProgram.remoteHost = Object.freeze({ handle });
})();
// Created by: @xorodev (CipherCoreDev). 2026