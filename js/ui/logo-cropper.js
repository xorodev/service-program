(() => {
    'use strict';

    const { OUTPUT_SIZE, MIN_SOURCE_PX, RECOMMENDED_PX, MAX_FILE_BYTES, MAX_ZOOM, ACCEPT } = ServiceProgram.programConfig.LOGO;

    const WORK_MAX_PX = 1600;
    const SVG_FALLBACK_PX = 1024;
    const PREVIEW_SIZE_PX = 56;
    const KEY_PAN_STEP = 0.05;
    const KEY_ZOOM_STEP = 0.2;
    const WHEEL_ZOOM_SPEED = 0.0018;
    const JPEG_QUALITY = 0.92;
    const SUPPORTED_LABEL = 'JPG, PNG, WEBP, GIF, BMP, AVIF o SVG';
    const MEGABYTE = 1024 * 1024;

    const ICONS = Object.freeze({
        rotate: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path><path d="M21 3v5h-5"></path>',
        center: '<circle cx="12" cy="12" r="3"></circle><path d="M12 2v4M12 18v4M2 12h4M18 12h4"></path>',
        minus: '<path d="M5 12h14"></path>',
        plus: '<path d="M12 5v14M5 12h14"></path>',
        swap: '<path d="M3 7h14l-4-4M21 17H7l4 4"></path>',
        apply: '<path d="M5 12l5 5L20 7"></path>',
        close: '<path d="M6 6l12 12M18 6L6 18"></path>'
    });

    const icon = name => `<svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

    let dialog = null;
    let elements = null;
    let session = null;

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    function formatSize(bytes) {
        return bytes >= MEGABYTE ? `${(bytes / MEGABYTE).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    function isSvg(file) {
        return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
    }

    function describeFormat(file) {
        const fromType = file.type.replace('image/', '').replace('svg+xml', 'svg').replace('jpeg', 'jpg');
        const fromName = (file.name.match(/\.([a-z0-9]+)$/i) || [])[1];
        return (fromType || fromName || 'imagen').toUpperCase();
    }

    function createCanvas(width, height) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));
        return canvas;
    }

    async function loadSource(file) {
        if (!file) throw new Error('No se seleccionó ninguna imagen.');
        if (file.size === 0) throw new Error('El archivo está vacío. Elija otra imagen.');
        if (file.size > MAX_FILE_BYTES) {
            throw new Error(`La imagen pesa ${formatSize(file.size)}. El máximo permitido es ${MAX_FILE_BYTES / MEGABYTE}MB.`);
        }
        if (file.type && !file.type.startsWith('image/')) {
            throw new Error(`El archivo no es una imagen. Utilice: ${SUPPORTED_LABEL}.`);
        }
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.decoding = 'async';
            image.src = url;
            try {
                await image.decode();
            } catch (error) {
                throw new Error(`No se pudo abrir la imagen. Verifique que sea ${SUPPORTED_LABEL} y que no esté dañada.`);
            }
            const vector = isSvg(file);
            let width = image.naturalWidth;
            let height = image.naturalHeight;
            if (!width || !height) {
                if (!vector) throw new Error('No se pudo leer el tamaño de la imagen.');
                width = SVG_FALLBACK_PX;
                height = SVG_FALLBACK_PX;
            }
            if (!vector && Math.min(width, height) < MIN_SOURCE_PX) {
                throw new Error(`La imagen mide ${width} × ${height} px. El mínimo es ${MIN_SOURCE_PX} × ${MIN_SOURCE_PX} px.`);
            }
            const scale = vector
                ? SVG_FALLBACK_PX / Math.max(width, height)
                : Math.min(1, WORK_MAX_PX / Math.max(width, height));
            const canvas = createCanvas(width * scale, height * scale);
            const context = canvas.getContext('2d');
            context.imageSmoothingQuality = 'high';
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            return {
                canvas,
                width: vector ? null : width,
                height: vector ? null : height,
                label: `${describeFormat(file)} · ${formatSize(file.size)}`
            };
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    function rotateCanvas(source, turns) {
        const normalized = ((turns % 4) + 4) % 4;
        if (normalized === 0) return source;
        const swap = normalized % 2 === 1;
        const canvas = createCanvas(swap ? source.height : source.width, swap ? source.width : source.height);
        const context = canvas.getContext('2d');
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate((normalized * Math.PI) / 2);
        context.drawImage(source, -source.width / 2, -source.height / 2);
        return canvas;
    }

    function cropSize() {
        const { canvas } = session.rotated;
        return Math.min(canvas.width, canvas.height) / session.zoom;
    }

    function constrain() {
        const { canvas } = session.rotated;
        const half = cropSize() / 2;
        session.cx = clamp(session.cx, half, canvas.width - half);
        session.cy = clamp(session.cy, half, canvas.height - half);
    }

    function resetView() {
        const { canvas } = session.rotated;
        session.zoom = 1;
        session.cx = canvas.width / 2;
        session.cy = canvas.height / 2;
    }

    function paintInto(target, size) {
        const context = target.getContext('2d');
        const crop = cropSize();
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, target.width, target.height);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(session.rotated.canvas, session.cx - crop / 2, session.cy - crop / 2, crop, crop, 0, 0, size, size);
    }

    function draw() {
        if (!session) return;
        session.frame = null;
        if (!dialog.open) return;
        constrain();
        paintInto(elements.canvas, elements.canvas.width);
        paintInto(elements.preview, elements.preview.width);
        elements.zoom.value = String(session.zoom);
        elements.zoom.setAttribute('aria-valuetext', `${Math.round(session.zoom * 100)} %`);
        elements.zoomOut.disabled = session.zoom <= 1.0001;
        elements.zoomIn.disabled = session.zoom >= MAX_ZOOM - 0.0001;
    }

    function scheduleDraw() {
        if (session && session.frame === null) session.frame = window.requestAnimationFrame(draw);
    }

    function zoomAt(nextZoom, anchorX, anchorY) {
        const zoom = clamp(nextZoom, 1, MAX_ZOOM);
        if (zoom === session.zoom) return;
        const stage = elements.stage.clientWidth;
        const before = cropSize();
        const sourceX = session.cx - before / 2 + (anchorX / stage) * before;
        const sourceY = session.cy - before / 2 + (anchorY / stage) * before;
        session.zoom = zoom;
        const after = cropSize();
        session.cx = sourceX - (anchorX / stage) * after + after / 2;
        session.cy = sourceY - (anchorY / stage) * after + after / 2;
        scheduleDraw();
    }

    function zoomCentered(nextZoom) {
        const half = elements.stage.clientWidth / 2;
        zoomAt(nextZoom, half, half);
    }

    function panBy(deltaX, deltaY) {
        const factor = cropSize() / elements.stage.clientWidth;
        session.cx -= deltaX * factor;
        session.cy -= deltaY * factor;
        scheduleDraw();
    }

    function sizeCanvases() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const stage = Math.max(1, Math.round(elements.stage.clientWidth * ratio));
        if (elements.canvas.width !== stage) {
            elements.canvas.width = stage;
            elements.canvas.height = stage;
        }
        const preview = Math.round(PREVIEW_SIZE_PX * ratio);
        if (elements.preview.width !== preview) {
            elements.preview.width = preview;
            elements.preview.height = preview;
        }
    }

    function showError(message) {
        elements.error.textContent = message;
        elements.error.hidden = !message;
    }

    function renderInfo() {
        const { width, height, label } = session.source;
        const dimension = width ? `${width} × ${height} px · ` : '';
        const low = width && Math.min(width, height) < RECOMMENDED_PX;
        elements.info.textContent = `${dimension}${label}`;
        elements.warning.hidden = !low;
        elements.warning.textContent = low
            ? `Resolución baja: se recomiendan ${RECOMMENDED_PX} × ${RECOMMENDED_PX} px o más para que el logotipo no se vea borroso.`
            : '';
    }

    function applySource(source) {
        session.source = source;
        session.turns = 0;
        session.rotated = { canvas: source.canvas };
        resetView();
        renderInfo();
        showError('');
        scheduleDraw();
    }

    function rotate() {
        const { canvas } = session.rotated;
        const turned = rotateCanvas(canvas, 1);
        session.rotated = { canvas: turned };
        resetView();
        scheduleDraw();
    }

    function buildOutput() {
        const crop = cropSize();
        let current = createCanvas(crop, crop);
        const first = current.getContext('2d');
        first.imageSmoothingQuality = 'high';
        first.drawImage(session.rotated.canvas, session.cx - crop / 2, session.cy - crop / 2, crop, crop, 0, 0, current.width, current.height);
        while (current.width >= OUTPUT_SIZE * 2) {
            const half = createCanvas(current.width / 2, current.height / 2);
            const context = half.getContext('2d');
            context.imageSmoothingQuality = 'high';
            context.drawImage(current, 0, 0, half.width, half.height);
            current = half;
        }
        const output = createCanvas(OUTPUT_SIZE, OUTPUT_SIZE);
        const context = output.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(current, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
        const { data } = context.getImageData(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
        let transparent = false;
        for (let index = 3; index < data.length; index += 4) {
            if (data[index] < 255) {
                transparent = true;
                break;
            }
        }
        return transparent ? output.toDataURL('image/png') : output.toDataURL('image/jpeg', JPEG_QUALITY);
    }

    function lockScroll(locked) {
        const root = document.documentElement;
        if (locked) root.style.setProperty('--scrollbar-width', `${window.innerWidth - root.clientWidth}px`);
        root.classList.toggle('cropper-open', locked);
    }

    function settle(result) {
        if (!session || session.settled) return;
        session.settled = true;
        const { resolve, observer } = session;
        if (session.frame !== null) window.cancelAnimationFrame(session.frame);
        observer?.disconnect();
        session = null;
        if (dialog.open) dialog.close();
        lockScroll(false);
        elements.picker.value = '';
        resolve(result);
    }

    async function chooseAnother(file) {
        if (!file || !session) return;
        elements.another.disabled = true;
        try {
            applySource(await loadSource(file));
        } catch (error) {
            showError(error.message);
        } finally {
            elements.another.disabled = false;
            elements.picker.value = '';
        }
    }

    function bindStage() {
        const pointers = new Map();
        let pinchDistance = 0;
        const stage = elements.stage;

        const localPoint = event => {
            const rect = stage.getBoundingClientRect();
            return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        };
        const currentDistance = () => {
            const [first, second] = [...pointers.values()];
            return Math.hypot(first.x - second.x, first.y - second.y);
        };

        stage.addEventListener('pointerdown', event => {
            if (!session) return;
            stage.setPointerCapture(event.pointerId);
            pointers.set(event.pointerId, localPoint(event));
            stage.classList.add('is-grabbing');
            if (pointers.size === 2) pinchDistance = currentDistance();
        });

        stage.addEventListener('pointermove', event => {
            if (!session || !pointers.has(event.pointerId)) return;
            const previous = pointers.get(event.pointerId);
            const point = localPoint(event);
            pointers.set(event.pointerId, point);
            if (pointers.size === 1) {
                panBy(point.x - previous.x, point.y - previous.y);
            } else if (pointers.size === 2) {
                const distance = currentDistance();
                if (pinchDistance > 0) {
                    const [first, second] = [...pointers.values()];
                    zoomAt(session.zoom * (distance / pinchDistance), (first.x + second.x) / 2, (first.y + second.y) / 2);
                }
                pinchDistance = distance;
            }
        });

        const release = event => {
            pointers.delete(event.pointerId);
            pinchDistance = pointers.size === 2 ? currentDistance() : 0;
            if (pointers.size === 0) stage.classList.remove('is-grabbing');
        };
        stage.addEventListener('pointerup', release);
        stage.addEventListener('pointercancel', release);

        stage.addEventListener('wheel', event => {
            if (!session) return;
            event.preventDefault();
            const { x, y } = localPoint(event);
            zoomAt(session.zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED), x, y);
        }, { passive: false });

        stage.addEventListener('keydown', event => {
            if (!session) return;
            const step = elements.stage.clientWidth * KEY_PAN_STEP;
            const actions = {
                ArrowLeft: () => panBy(step, 0),
                ArrowRight: () => panBy(-step, 0),
                ArrowUp: () => panBy(0, step),
                ArrowDown: () => panBy(0, -step),
                '+': () => zoomCentered(session.zoom + KEY_ZOOM_STEP),
                '=': () => zoomCentered(session.zoom + KEY_ZOOM_STEP),
                '-': () => zoomCentered(session.zoom - KEY_ZOOM_STEP)
            };
            const action = actions[event.key];
            if (!action) return;
            event.preventDefault();
            action();
        });
    }

    function template() {
        return `
            <div class="cropper-head">
                <h2 id="logo-cropper-title">Ajustar logotipo</h2>
                <p>Arrastre la imagen para moverla y use el control de zoom para acercarla. Solo se verá la parte que queda dentro del círculo.</p>
            </div>
            <div class="cropper-body">
                <div class="cropper-stage" id="logo-cropper-stage" tabindex="0" role="group" aria-label="Área de recorte. Utilice las flechas para mover la imagen y más o menos para acercar o alejar.">
                    <canvas aria-hidden="true"></canvas>
                    <div class="cropper-grid" aria-hidden="true"></div>
                    <div class="cropper-mask" aria-hidden="true"></div>
                </div>
                <div class="cropper-zoom">
                    <button type="button" class="cropper-icon-btn" data-cropper-zoom-out aria-label="Alejar">${icon('minus')}</button>
                    <input type="range" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="Zoom">
                    <button type="button" class="cropper-icon-btn" data-cropper-zoom-in aria-label="Acercar">${icon('plus')}</button>
                </div>
                <div class="cropper-tools">
                    <div class="cropper-tool-buttons">
                        <button type="button" class="cropper-tool-btn" data-cropper-rotate>${icon('rotate')}<span>Girar</span></button>
                        <button type="button" class="cropper-tool-btn" data-cropper-center>${icon('center')}<span>Centrar</span></button>
                    </div>
                    <div class="cropper-preview" aria-hidden="true">
                        <canvas width="${PREVIEW_SIZE_PX}" height="${PREVIEW_SIZE_PX}"></canvas>
                        <span>Vista previa</span>
                    </div>
                </div>
                <p class="cropper-info" data-cropper-info></p>
                <p class="cropper-warning" data-cropper-warning hidden></p>
                <p class="cropper-error" data-cropper-error role="alert" hidden></p>
            </div>
            <div class="cropper-actions">
                <button type="button" class="cropper-btn cropper-btn-ghost" data-cropper-discard>${icon('close')}<span>Descartar</span></button>
                <button type="button" class="cropper-btn" data-cropper-another>${icon('swap')}<span>Elegir otra imagen...</span></button>
                <button type="button" class="cropper-btn cropper-btn-primary" data-cropper-apply>${icon('apply')}<span>¡Aplicar logotipo!</span></button>
            </div>
            <input type="file" accept="${ACCEPT}" hidden data-cropper-picker>
        `;
    }

    function ensureDialog() {
        if (dialog) return;
        dialog = document.createElement('dialog');
        dialog.id = 'logo-cropper';
        dialog.className = 'cropper-dialog';
        dialog.setAttribute('aria-labelledby', 'logo-cropper-title');
        dialog.dataset.noSwipe = '';
        dialog.innerHTML = template();
        document.body.append(dialog);
        elements = {
            stage: dialog.querySelector('.cropper-stage'),
            canvas: dialog.querySelector('.cropper-stage canvas'),
            preview: dialog.querySelector('.cropper-preview canvas'),
            zoom: dialog.querySelector('input[type="range"]'),
            zoomIn: dialog.querySelector('[data-cropper-zoom-in]'),
            zoomOut: dialog.querySelector('[data-cropper-zoom-out]'),
            info: dialog.querySelector('[data-cropper-info]'),
            warning: dialog.querySelector('[data-cropper-warning]'),
            error: dialog.querySelector('[data-cropper-error]'),
            another: dialog.querySelector('[data-cropper-another]'),
            picker: dialog.querySelector('[data-cropper-picker]')
        };
        elements.zoom.addEventListener('input', () => zoomCentered(Number(elements.zoom.value)));
        elements.zoomIn.addEventListener('click', () => zoomCentered(session.zoom + KEY_ZOOM_STEP));
        elements.zoomOut.addEventListener('click', () => zoomCentered(session.zoom - KEY_ZOOM_STEP));
        dialog.querySelector('[data-cropper-rotate]').addEventListener('click', rotate);
        dialog.querySelector('[data-cropper-center]').addEventListener('click', () => {
            resetView();
            scheduleDraw();
        });
        dialog.querySelector('[data-cropper-discard]').addEventListener('click', () => settle({ status: 'discarded' }));
        elements.another.addEventListener('click', () => elements.picker.click());
        elements.picker.addEventListener('change', () => chooseAnother(elements.picker.files[0]));
        dialog.querySelector('[data-cropper-apply]').addEventListener('click', () => {
            if (!session) return;
            settle({ status: 'applied', dataUrl: buildOutput() });
        });
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            settle({ status: 'discarded' });
        });
        dialog.addEventListener('close', () => settle({ status: 'discarded' }));
        bindStage();
    }

    async function open(file) {
        let source;
        try {
            source = await loadSource(file);
        } catch (error) {
            return { status: 'error', message: error.message };
        }
        ensureDialog();
        if (session) settle({ status: 'discarded' });
        return new Promise(resolve => {
            session = { resolve, frame: null, settled: false, zoom: 1, cx: 0, cy: 0, source: null, rotated: null, observer: null };
            lockScroll(true);
            dialog.showModal();
            sizeCanvases();
            applySource(source);
            if ('ResizeObserver' in window) {
                session.observer = new ResizeObserver(() => {
                    sizeCanvases();
                    scheduleDraw();
                });
                session.observer.observe(elements.stage);
            }
            elements.stage.focus({ preventScroll: true });
        });
    }

    ServiceProgram.logoCropper = Object.freeze({ open, ACCEPT });
})();
// Created by: @xorodev (CipherCoreDev). 2026