'use strict';

const SHELL_CACHE = 'service-program-shell-v2';
const FONT_CACHE = 'service-program-fonts-v1';
const KNOWN_CACHES = [SHELL_CACHE, FONT_CACHE];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const EXTRA_ASSETS = ['assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png'];
const LOCAL_ASSET_PATTERN = /(?:src|href)="((?!https?:|\/\/|#|data:)[^"]+\.(?:js|css|svg|png|jpg|webmanifest))"/g;
const FONT_STYLESHEET_PATTERN = /href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/;
const FONT_FILE_PATTERN = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g;

async function precacheShell() {
    const cache = await caches.open(SHELL_CACHE);
    const response = await fetch('./', { cache: 'reload' });
    const html = await response.clone().text();
    await cache.put('./', response);
    const assets = new Set([...html.matchAll(LOCAL_ASSET_PATTERN)].map(match => match[1]).concat(EXTRA_ASSETS));
    await Promise.all([...assets].map(asset => cache.add(asset).catch(() => {})));
    return html;
}

async function precacheFonts(html) {
    const match = FONT_STYLESHEET_PATTERN.exec(html);
    if (!match) return;
    const stylesheetUrl = match[1].replace(/&amp;/g, '&');
    const cache = await caches.open(FONT_CACHE);
    const response = await fetch(stylesheetUrl);
    if (!response.ok) return;
    const css = await response.clone().text();
    await cache.put(stylesheetUrl, response);
    const files = new Set([...css.matchAll(FONT_FILE_PATTERN)].map(file => file[1]));
    await Promise.all([...files].map(file => cache.add(file).catch(() => {})));
}

self.addEventListener('install', event => {
    event.waitUntil(
        precacheShell()
            .then(html => precacheFonts(html).catch(() => {}))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => !KNOWN_CACHES.includes(key)).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

async function fontResponse(request) {
    const cache = await caches.open(FONT_CACHE);
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
    return response;
}

async function appResponse(request) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(SHELL_CACHE);
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: false });
        if (cached) return cached;
        if (request.mode === 'navigate') {
            const shell = await caches.match('./');
            if (shell) return shell;
        }
        return Response.error();
    }
}

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);

    if (FONT_HOSTS.includes(url.hostname)) {
        event.respondWith(fontResponse(request).catch(() => Response.error()));
        return;
    }

    if (url.origin !== self.location.origin || url.searchParams.has('connection-check')) return;
    event.respondWith(appResponse(request));
});
// Created by: @xorodev (CipherCoreDev). 2026