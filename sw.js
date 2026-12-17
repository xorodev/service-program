'use strict';

const CACHE_NAME = 'service-program-shell-v1';

const LOCAL_ASSET_PATTERN = /(?:src|href)="((?!https?:|\/\/|#|data:)[^"]+\.(?:js|css|svg|png|jpg|webmanifest))"/g;

async function precacheShell() {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch('./', { cache: 'reload' });
    const html = await response.clone().text();
    await cache.put('./', response);
    const assets = [...new Set([...html.matchAll(LOCAL_ASSET_PATTERN)].map(match => match[1]))];
    await Promise.all(assets.map(asset => cache.add(asset).catch(() => {})));
}

self.addEventListener('install', event => {
    event.waitUntil(precacheShell().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin || url.searchParams.has('connection-check')) return;

    event.respondWith(
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request).then(cached => cached || (request.mode === 'navigate' ? caches.match('./') : Response.error())))
    );
});
// Created by: @xorodev (CipherCoreDev). 2026