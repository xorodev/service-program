(() => {
    'use strict';

    const STORAGE_KEY = 'service-program:last-update-v1';
    const ENDPOINT = 'https://api.github.com/repos/xorodev/service-program/commits?per_page=1';
    const REFRESH_MS = 30 * 60 * 1000;
    const TIMEOUT_MS = 6000;

    function readCache() {
        try {
            const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
            if (saved && typeof saved.date === 'string' && Number.isFinite(saved.checkedAt)) return saved;
        } catch (error) {
            return null;
        }
        return null;
    }

    function writeCache(date) {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ date, checkedAt: Date.now() }));
        } catch (error) {
            return;
        }
    }

    function pad(value) {
        return String(value).padStart(2, '0');
    }

    function format(iso) {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return null;
        const weekday = date.toLocaleDateString('es', { weekday: 'long' });
        const day = weekday.charAt(0).toUpperCase() + weekday.slice(1);
        const hours = date.getHours();
        const hour12 = hours % 12 || 12;
        const period = hours < 12 ? 'a.m.' : 'p.m.';
        return `${day}, ${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} | ${pad(hour12)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${period}`;
    }

    async function fetchLatest() {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
            const response = await fetch(ENDPOINT, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
            if (!response.ok) return null;
            const [latest] = await response.json();
            return latest?.commit?.committer?.date || latest?.commit?.author?.date || null;
        } catch (error) {
            return null;
        } finally {
            window.clearTimeout(timer);
        }
    }

    let pending = Promise.resolve();

    async function run(onUpdate) {
        const cached = readCache();
        if (cached) onUpdate(format(cached.date));
        if (cached && Date.now() - cached.checkedAt < REFRESH_MS) return;
        const latest = await fetchLatest();
        if (!latest) return;
        writeCache(latest);
        onUpdate(format(latest));
    }

    function load(onUpdate) {
        pending = run(onUpdate);
        return pending;
    }

    function settled() {
        return pending;
    }

    ServiceProgram.lastUpdate = Object.freeze({ load, settled });
})();
// Created by: @xorodev (CipherCoreDev). 2026