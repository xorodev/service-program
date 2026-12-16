(() => {
    'use strict';

    const { SAMPLE_PX, ALPHA_MIN, CHANNEL_SHIFT } = ServiceProgram.programConfig.LOGO_BORDER;

    const toHex = value => value.toString(16).padStart(2, '0');

    function loadImage(dataUrl) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Logo could not be decoded'));
            image.src = dataUrl;
        });
    }

    function readPixels(image) {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_PX;
        canvas.height = SAMPLE_PX;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, SAMPLE_PX, SAMPLE_PX);
        return context.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data;
    }

    function pickDominant(pixels) {
        const radius = SAMPLE_PX / 2;
        const buckets = new Map();
        for (let y = 0; y < SAMPLE_PX; y++) {
            for (let x = 0; x < SAMPLE_PX; x++) {
                if ((x + 0.5 - radius) ** 2 + (y + 0.5 - radius) ** 2 > radius ** 2) continue;
                const offset = (y * SAMPLE_PX + x) * 4;
                if (pixels[offset + 3] < ALPHA_MIN) continue;
                const red = pixels[offset];
                const green = pixels[offset + 1];
                const blue = pixels[offset + 2];
                const key = ((red >> CHANNEL_SHIFT) << 16) | ((green >> CHANNEL_SHIFT) << 8) | (blue >> CHANNEL_SHIFT);
                const bucket = buckets.get(key) || { count: 0, red: 0, green: 0, blue: 0 };
                bucket.count += 1;
                bucket.red += red;
                bucket.green += green;
                bucket.blue += blue;
                buckets.set(key, bucket);
            }
        }
        let best = null;
        for (const bucket of buckets.values()) {
            if (!best || bucket.count > best.count) best = bucket;
        }
        if (!best) return null;
        return `#${toHex(Math.round(best.red / best.count))}${toHex(Math.round(best.green / best.count))}${toHex(Math.round(best.blue / best.count))}`;
    }

    async function extractDominant(dataUrl) {
        try {
            return pickDominant(readPixels(await loadImage(dataUrl)));
        } catch (error) {
            console.warn('Dominant logo color could not be detected:', error);
            return null;
        }
    }

    ServiceProgram.logoColor = Object.freeze({ extractDominant });
})();
// Created by: @xorodev (CipherCoreDev). 2026