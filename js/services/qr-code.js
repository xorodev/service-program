(() => {
    'use strict';

    const { SYNC } = ServiceProgram.programConfig;
    const { MAX_MODULES, QUIET_MODULES } = SYNC;
    const LEVELS = ['M', 'L'];
    const BACKGROUND = '#ffffff';
    const FOREGROUND = '#000000';
    const FOOTER_LABEL_COLOR = '#475569';
    const FOOTER_VALUE_COLOR = '#0f172a';
    const FOOTER_FONT_RATIO = 0.026;
    const FOOTER_LINE_RATIO = 1.6;
    const FOOTER_BOTTOM_RATIO = 0.7;
    const FOOTER_MAX_WIDTH_RATIO = 0.92;
    const IMAGE_METADATA = Object.freeze({
        Title: 'Programa del Servicio | Código QR de sincronización',
        Author: '@xorodev',
        Alias: 'Wilfredo',
        Description: SYNC.SHARE_TEXT,
        Keywords: 'QR, código QR, sincronización, Programa del Servicio, xorodev, CipherCoreDev',
        Copyright: '© 2026 @xorodev (CipherCoreDev)',
        Source: 'https://xorodev.github.io/service-program/',
        Reference: 'https://github.com/xorodev/service-program',
        Software: 'Programa del Servicio'
    });

    function isAvailable() {
        return typeof qrcode === 'function';
    }

    function build(text) {
        for (const level of LEVELS) {
            try {
                const code = qrcode(0, level);
                code.addData(text);
                code.make();
                if (code.getModuleCount() <= MAX_MODULES) return code;
            } catch (error) {
                console.warn('QR code could not be built:', error);
            }
        }
        return null;
    }

    function render(text, targetPx) {
        if (!isAvailable()) return null;
        const code = build(text);
        if (code === null) return null;
        const count = code.getModuleCount();
        const total = count + QUIET_MODULES * 2;
        const scale = Math.max(2, Math.floor(targetPx / total));
        const canvas = document.createElement('canvas');
        canvas.width = total * scale;
        canvas.height = total * scale;
        const context = canvas.getContext('2d');
        context.fillStyle = BACKGROUND;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = FOREGROUND;
        for (let row = 0; row < count; row += 1) {
            for (let column = 0; column < count; column += 1) {
                if (code.isDark(row, column)) {
                    context.fillRect((column + QUIET_MODULES) * scale, (row + QUIET_MODULES) * scale, scale, scale);
                }
            }
        }
        return canvas;
    }

    async function loadFooterFonts(family, size) {
        if (!document.fonts) return;
        await Promise.all([`400 ${size}px ${family}`, `700 ${size}px ${family}`].map(font => document.fonts.load(font).catch(() => undefined)));
    }

    function measureFooter(lines, family, size) {
        const probe = document.createElement('canvas').getContext('2d');
        return lines.map(({ label, value }) => {
            probe.font = `400 ${size}px ${family}`;
            const labelWidth = probe.measureText(label).width;
            probe.font = `700 ${size}px ${family}`;
            return { labelWidth, valueWidth: probe.measureText(value).width };
        });
    }

    async function withFooter(canvas, lines) {
        if (!lines.length) return canvas;
        const family = getComputedStyle(document.body).fontFamily;
        const width = canvas.width;
        let size = Math.round(width * FOOTER_FONT_RATIO);
        await loadFooterFonts(family, size);
        let widths = measureFooter(lines, family, size);
        const widest = Math.max(...widths.map(({ labelWidth, valueWidth }) => labelWidth + valueWidth));
        if (widest > width * FOOTER_MAX_WIDTH_RATIO) {
            size = Math.floor(size * (width * FOOTER_MAX_WIDTH_RATIO) / widest);
            widths = measureFooter(lines, family, size);
        }
        const lineHeight = Math.round(size * FOOTER_LINE_RATIO);
        const output = document.createElement('canvas');
        output.width = width;
        output.height = canvas.height + lines.length * lineHeight + Math.round(size * FOOTER_BOTTOM_RATIO);
        const context = output.getContext('2d');
        context.fillStyle = BACKGROUND;
        context.fillRect(0, 0, output.width, output.height);
        context.drawImage(canvas, 0, 0);
        context.textBaseline = 'middle';
        context.textAlign = 'left';
        lines.forEach(({ label, value }, index) => {
            const { labelWidth, valueWidth } = widths[index];
            const x = (width - labelWidth - valueWidth) / 2;
            const y = canvas.height + (index + 0.5) * lineHeight;
            context.font = `400 ${size}px ${family}`;
            context.fillStyle = FOOTER_LABEL_COLOR;
            context.fillText(label, x, y);
            context.font = `700 ${size}px ${family}`;
            context.fillStyle = FOOTER_VALUE_COLOR;
            context.fillText(value, x + labelWidth, y);
        });
        return output;
    }

    async function toBlob(canvas) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        return ServiceProgram.pngMetadata.embed(blob, { ...IMAGE_METADATA, 'Creation Time': new Date().toISOString() });
    }

    ServiceProgram.qrCode = Object.freeze({ isAvailable, render, withFooter, toBlob });
})();
// Created by: @xorodev (CipherCoreDev). 2026