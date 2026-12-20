(() => {
    'use strict';

    const { SCAN_INTERVAL_MS, SCAN_BACKUP_EVERY, SCAN_MAX_PX, IMAGE_MAX_PX, MAX_IMAGE_BYTES } = ServiceProgram.programConfig.SYNC;

    const CameraFailure = Object.freeze({ UNSUPPORTED: 'unsupported', DENIED: 'denied', NOT_FOUND: 'not-found', FAILED: 'failed' });
    const ImageStatus = Object.freeze({ OK: 'ok', INVALID: 'invalid', EMPTY: 'empty' });
    const DENIED_ERRORS = ['NotAllowedError', 'SecurityError'];
    const MISSING_ERRORS = ['NotFoundError', 'OverconstrainedError', 'DevicesNotFoundError'];
    const DECODER_URL = 'js/vendor/jsQR.min.js';

    let decoderLoading = null;
    let nativeDetector;

    function isDecoderAvailable() {
        return typeof jsQR === 'function';
    }

    function isCameraSupported() {
        return window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);
    }

    function loadDecoder() {
        if (isDecoderAvailable()) return Promise.resolve(true);
        if (decoderLoading === null) {
            decoderLoading = new Promise(resolve => {
                const script = document.createElement('script');
                script.src = DECODER_URL;
                script.async = true;
                script.onload = () => resolve(isDecoderAvailable());
                script.onerror = () => {
                    script.remove();
                    decoderLoading = null;
                    resolve(false);
                };
                document.head.append(script);
            });
        }
        return decoderLoading;
    }

    async function getNativeDetector() {
        if (nativeDetector !== undefined) return nativeDetector;
        nativeDetector = null;
        if (!('BarcodeDetector' in window)) return nativeDetector;
        try {
            const formats = await window.BarcodeDetector.getSupportedFormats();
            if (formats.includes('qr_code')) nativeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
        } catch (error) {
            nativeDetector = null;
        }
        return nativeDetector;
    }

    async function detectNative(detector, source) {
        try {
            const codes = await detector.detect(source);
            return codes.length ? codes[0].rawValue : null;
        } catch (error) {
            nativeDetector = null;
            return null;
        }
    }

    function classify(error) {
        if (DENIED_ERRORS.includes(error?.name)) return CameraFailure.DENIED;
        if (MISSING_ERRORS.includes(error?.name)) return CameraFailure.NOT_FOUND;
        return CameraFailure.FAILED;
    }

    function stopStream(stream) {
        if (stream) stream.getTracks().forEach(track => track.stop());
    }

    function fitSize(width, height, limit) {
        const scale = Math.min(1, limit / Math.max(width, height));
        return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
    }

    function detectFrame(video, canvas, context) {
        const { width, height } = fitSize(video.videoWidth, video.videoHeight, SCAN_MAX_PX);
        canvas.width = width;
        canvas.height = height;
        context.drawImage(video, 0, 0, width, height);
        const found = jsQR(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'dontInvert' });
        return found ? found.data : null;
    }

    function describeZoom(capabilities, settings) {
        if (!capabilities.zoom) return null;
        const { min, max, step } = capabilities.zoom;
        return { min, max, step: step || 0.1, value: settings.zoom ?? min };
    }

    async function startCamera(video, onCode) {
        if (!isCameraSupported() || !(await loadDecoder())) return { ok: false, reason: CameraFailure.UNSUPPORTED };
        let stream = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            video.srcObject = stream;
            await video.play();
        } catch (error) {
            stopStream(stream);
            video.srcObject = null;
            return { ok: false, reason: classify(error) };
        }
        const track = stream.getVideoTracks()[0];
        const capabilities = track.getCapabilities?.() ?? {};
        const applyConstraint = constraint => track.applyConstraints({ advanced: [constraint] }).catch(() => undefined);
        if (capabilities.focusMode?.includes('continuous')) applyConstraint({ focusMode: 'continuous' });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        let active = true;
        let busy = false;
        let misses = 0;
        let frame = 0;
        let lastScan = 0;
        const tick = async time => {
            if (!active) return;
            frame = requestAnimationFrame(tick);
            if (busy || time - lastScan < SCAN_INTERVAL_MS || video.readyState < 2 || !video.videoWidth) return;
            busy = true;
            lastScan = time;
            try {
                const detector = await getNativeDetector();
                let text = null;
                if (detector !== null) {
                    text = await detectNative(detector, video);
                    misses += 1;
                }
                if (text === null && (detector === null || misses % SCAN_BACKUP_EVERY === 0)) text = detectFrame(video, canvas, context);
                if (active && text !== null) onCode(text);
            } finally {
                busy = false;
            }
        };
        frame = requestAnimationFrame(tick);
        const stop = () => {
            active = false;
            cancelAnimationFrame(frame);
            stopStream(stream);
            video.srcObject = null;
        };
        return {
            ok: true,
            stop,
            zoom: describeZoom(capabilities, track.getSettings()),
            torch: Boolean(capabilities.torch),
            setZoom: value => applyConstraint({ zoom: value }),
            setTorch: enabled => applyConstraint({ torch: enabled })
        };
    }

    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const image = new Image();
            image.onload = () => {
                URL.revokeObjectURL(url);
                resolve(image);
            };
            image.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Image could not be loaded'));
            };
            image.src = url;
        });
    }

    async function readImage(file) {
        const isImage = file && typeof file.type === 'string' && file.type.startsWith('image/');
        if (!isImage || file.size > MAX_IMAGE_BYTES) return { status: ImageStatus.INVALID, text: null };
        if (!(await loadDecoder())) return { status: ImageStatus.INVALID, text: null };
        try {
            const image = await loadImage(file);
            const { width, height } = fitSize(image.naturalWidth, image.naturalHeight, IMAGE_MAX_PX);
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            context.drawImage(image, 0, 0, width, height);
            const detector = await getNativeDetector();
            const nativeText = detector === null ? null : await detectNative(detector, canvas);
            if (nativeText !== null) return { status: ImageStatus.OK, text: nativeText };
            const found = jsQR(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'attemptBoth' });
            return found ? { status: ImageStatus.OK, text: found.data } : { status: ImageStatus.EMPTY, text: null };
        } catch (error) {
            console.warn('QR image could not be read:', error);
            return { status: ImageStatus.INVALID, text: null };
        }
    }

    ServiceProgram.qrScanner = Object.freeze({ CameraFailure, ImageStatus, isCameraSupported, startCamera, readImage });
})();
// Created by: @xorodev (CipherCoreDev). 2026