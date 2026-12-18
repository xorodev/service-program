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
    const THEME_PAD_RATIO = 0.1;
    const THEME_STROKE_RATIO = 0.004;
    const THEME_LOGO_RATIO = 0.12;
    const THEME_GAP_RATIO = 0.04;
    const THEME_TITLE_RATIO = 0.05;
    const THEME_FOOTER_RATIO = 0.032;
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

    function fitText(context, text, font, maxWidth, size) {
        let current = size;
        context.font = font(current);
        const width = context.measureText(text).width;
        if (width > maxWidth) {
            current = Math.floor(current * maxWidth / width);
            context.font = font(current);
        }
        return current;
    }

    function drawLogo(context, logo, centerX, centerY, diameter, stroke) {
        const radius = diameter / 2;
        context.save();
        context.beginPath();
        context.arc(centerX, centerY, radius, 0, Math.PI * 2);
        context.fillStyle = logo.background;
        context.fill();
        if (logo.image) {
            context.clip();
            context.drawImage(logo.image, centerX - radius, centerY - radius, diameter, diameter);
        } else {
            context.strokeStyle = logo.color;
            context.lineWidth = stroke * 1.4;
            context.lineCap = 'round';
            const arm = radius * 0.42;
            context.beginPath();
            context.moveTo(centerX, centerY - arm);
            context.lineTo(centerX, centerY + arm);
            context.moveTo(centerX - arm * 0.6, centerY - arm * 0.45);
            context.lineTo(centerX + arm * 0.6, centerY - arm * 0.45);
            context.stroke();
        }
        context.restore();
        context.beginPath();
        context.arc(centerX, centerY, radius - stroke / 2, 0, Math.PI * 2);
        context.strokeStyle = logo.border;
        context.lineWidth = stroke;
        context.stroke();
    }

    function roundedPath(context, x, y, width, height, radius) {
        context.beginPath();
        context.roundRect(x, y, width, height, radius);
    }

    async function withTheme(canvas, lines, theme) {
        if (!theme) return withFooter(canvas, lines);
        const width = canvas.width;
        const pad = Math.round(width * THEME_PAD_RATIO);
        const stroke = Math.max(2, Math.round(width * THEME_STROKE_RATIO));
        const logoSize = Math.round(width * THEME_LOGO_RATIO);
        const gap = Math.round(width * THEME_GAP_RATIO);
        const titleSize = Math.round(width * THEME_TITLE_RATIO);
        const footerSize = Math.round(width * THEME_FOOTER_RATIO);
        const lineHeight = Math.round(footerSize * FOOTER_LINE_RATIO);
        const bodyFamily = getComputedStyle(document.body).fontFamily;
        const titleFont = size => `900 ${size}px ${theme.titleFamily}`;
        await Promise.all([
            loadFooterFonts(bodyFamily, footerSize),
            document.fonts ? document.fonts.load(titleFont(titleSize)).catch(() => undefined) : undefined
        ]);
        const output = document.createElement('canvas');
        output.width = width + pad * 2;
        output.height = pad + logoSize + gap + Math.round(titleSize * 1.5) + gap + canvas.height + gap + stroke + gap + lines.length * lineHeight + pad;
        const context = output.getContext('2d');
        context.fillStyle = theme.background;
        context.fillRect(0, 0, output.width, output.height);
        const inset = Math.round(pad * 0.3);
        roundedPath(context, inset, inset, output.width - inset * 2, output.height - inset * 2, Math.round(width * 0.06));
        context.strokeStyle = theme.border;
        context.lineWidth = stroke;
        context.stroke();
        const centerX = output.width / 2;
        let y = pad;
        drawLogo(context, theme.logo, centerX, y + logoSize / 2, logoSize, stroke);
        y += logoSize + gap;
        context.textBaseline = 'middle';
        context.textAlign = 'center';
        context.fillStyle = theme.titleColor;
        if ('letterSpacing' in context) context.letterSpacing = `${Math.round(titleSize * 0.08)}px`;
        const fittedTitle = fitText(context, theme.title, titleFont, width, titleSize);
        context.font = titleFont(fittedTitle);
        context.fillText(theme.title, centerX, y + titleSize * 0.75);
        if ('letterSpacing' in context) context.letterSpacing = '0px';
        y += Math.round(titleSize * 1.5) + gap;
        context.save();
        roundedPath(context, pad, y, width, canvas.height, Math.round(width * 0.04));
        context.clip();
        context.drawImage(canvas, pad, y);
        context.restore();
        roundedPath(context, pad, y, width, canvas.height, Math.round(width * 0.04));
        context.strokeStyle = theme.border;
        context.lineWidth = stroke;
        context.stroke();
        y += canvas.height + gap;
        context.fillStyle = theme.border;
        context.fillRect(pad, y, width, stroke);
        y += stroke + gap;
        context.textAlign = 'left';
        const labelFont = size => `400 ${size}px ${bodyFamily}`;
        const valueFont = size => `700 ${size}px ${bodyFamily}`;
        let size = footerSize;
        const measure = fontSize => lines.map(({ label, value }) => {
            context.font = labelFont(fontSize);
            const labelWidth = context.measureText(label).width;
            context.font = valueFont(fontSize);
            return { labelWidth, valueWidth: context.measureText(value).width };
        });
        let widths = measure(size);
        const widest = Math.max(...widths.map(({ labelWidth, valueWidth }) => labelWidth + valueWidth));
        if (widest > width) {
            size = Math.floor(size * width / widest);
            widths = measure(size);
        }
        lines.forEach(({ label, value }, index) => {
            const { labelWidth, valueWidth } = widths[index];
            const x = (output.width - labelWidth - valueWidth) / 2;
            const lineY = y + (index + 0.5) * lineHeight;
            context.font = labelFont(size);
            context.fillStyle = theme.labelColor;
            context.fillText(label, x, lineY);
            context.font = valueFont(size);
            context.fillStyle = theme.valueColor;
            context.fillText(value, x + labelWidth, lineY);
        });
        return output;
    }

    async function toBlob(canvas) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        return ServiceProgram.pngMetadata.embed(blob, { ...IMAGE_METADATA, 'Creation Time': new Date().toISOString() });
    }

    ServiceProgram.qrCode = Object.freeze({ isAvailable, render, withFooter, withTheme, toBlob });
})();
// Created by: @xorodev (CipherCoreDev). 2026