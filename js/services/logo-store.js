(() => {
    'use strict';

    const { STORAGE_KEY } = ServiceProgram.programConfig.LOGO;
    const DATA_URL_PATTERN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

    function buildId(dataUrl) {
        let hash = 5381;
        for (let index = 0; index < dataUrl.length; index += 7) {
            hash = ((hash << 5) + hash + dataUrl.charCodeAt(index)) | 0;
        }
        return `${(hash >>> 0).toString(36)}${dataUrl.length.toString(36)}`;
    }

    function isValidDataUrl(candidate) {
        return typeof candidate === 'string' && DATA_URL_PATTERN.test(candidate);
    }

    function read() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (raw === null) return null;
            const saved = JSON.parse(raw);
            if (!saved || !isValidDataUrl(saved.dataUrl)) return null;
            return { dataUrl: saved.dataUrl, id: buildId(saved.dataUrl) };
        } catch (error) {
            console.warn('Stored logo could not be read:', error);
            return null;
        }
    }

    function write(dataUrl) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataUrl }));
            return true;
        } catch (error) {
            console.warn('Logo could not be stored:', error);
            return false;
        }
    }

    function clear() {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            console.warn('Stored logo could not be removed:', error);
        }
    }

    ServiceProgram.logoStore = Object.freeze({ read, write, clear, buildId, isValidDataUrl });
})();
// Created by: @xorodev (CipherCoreDev). 2026