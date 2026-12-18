const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'admin-src', 'panel.js');
const payloadPath = path.join(root, 'assets', 'app.dat');
const tokenPath = path.join(root, 'admin-src', 'token.txt');
const KEY_BYTES = 32;
const IV_BYTES = 12;
const SITE_URL = 'https://xorodev.github.io/service-program/';

function toBase64Url(buffer) {
    return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function readToken() {
    const requested = process.argv.includes('--keep') && fs.existsSync(tokenPath) ? fs.readFileSync(tokenPath, 'utf8').trim() : null;
    return requested || toBase64Url(crypto.randomBytes(KEY_BYTES));
}

const token = readToken();
const key = Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
if (key.length !== KEY_BYTES) throw new Error('Invalid token');
const iv = crypto.randomBytes(IV_BYTES);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const encrypted = Buffer.concat([cipher.update(fs.readFileSync(sourcePath, 'utf8'), 'utf8'), cipher.final()]);
const packed = Buffer.concat([iv, encrypted, cipher.getAuthTag()]);

fs.writeFileSync(payloadPath, toBase64Url(packed));
fs.writeFileSync(tokenPath, `${token}\n`);

console.log('Panel sealed: assets/app.dat');
console.log(`Private address (keep it secret): ${SITE_URL}#!${token}`);
// Created by: @xorodev (CipherCoreDev). 2026