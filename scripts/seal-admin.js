const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'admin-src', 'panel.js');
const payloadPath = path.join(root, 'assets', 'app.dat');
const tokenPath = path.join(root, 'admin-src', 'token.txt');
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const LINK_CHECK_BYTES = 16;
const LINK_CHECK_LABEL = 'sp-link-check';
const KDF_ITERATIONS = 600000;
const MIN_PASSWORD_LENGTH = 7;
const RECOMMENDED_PASSWORD_LENGTH = 12;
const PASSWORD_VARIABLE = 'SP_ADMIN_PASSWORD';
const SITE_URL = 'https://xorodev.github.io/service-program/';

function toBase64Url(buffer) {
    return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function linkCheck(tokenBytes) {
    return crypto.createHash('sha256').update(LINK_CHECK_LABEL).update(tokenBytes).digest().subarray(0, LINK_CHECK_BYTES);
}

function readToken() {
    const rotate = process.argv.includes('--rotate');
    const saved = !rotate && fs.existsSync(tokenPath) ? fs.readFileSync(tokenPath, 'utf8').trim() : null;
    return { token: saved || toBase64Url(crypto.randomBytes(KEY_BYTES)), renewed: !saved };
}

function promptHidden(question) {
    return new Promise(resolve => {
        const input = process.stdin;
        process.stdout.write(question);
        input.setRawMode(true);
        input.setEncoding('utf8');
        input.resume();
        let value = '';
        const onData = chunk => {
            for (const character of chunk) {
                if (character === '\r' || character === '\n') {
                    input.setRawMode(false);
                    input.pause();
                    input.off('data', onData);
                    process.stdout.write('\n');
                    resolve(value);
                    return;
                }
                if (character === '\u0003') process.exit(1);
                if (character === '\u007f' || character === '\b') value = value.slice(0, -1);
                else value += character;
            }
        };
        input.on('data', onData);
    });
}

async function readPassword() {
    if (process.env[PASSWORD_VARIABLE]) return process.env[PASSWORD_VARIABLE];
    if (!process.stdin.isTTY) throw new Error(`Run it in a terminal or set ${PASSWORD_VARIABLE}`);
    const password = await promptHidden('Access password: ');
    if (password !== (await promptHidden('Repeat the password: '))) throw new Error('The passwords do not match');
    return password;
}

async function main() {
    const { token, renewed } = readToken();
    const tokenBytes = Buffer.from(token.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (tokenBytes.length !== KEY_BYTES) throw new Error('Invalid token');
    const password = (await readPassword()).normalize('NFC');
    if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);
    const salt = crypto.randomBytes(SALT_BYTES);
    const iv = crypto.randomBytes(IV_BYTES);
    const key = crypto.pbkdf2Sync(password, Buffer.concat([salt, tokenBytes]), KDF_ITERATIONS, KEY_BYTES, 'sha256');
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(fs.readFileSync(sourcePath, 'utf8'), 'utf8'), cipher.final()]);
    const packed = Buffer.concat([linkCheck(tokenBytes), salt, iv, encrypted, cipher.getAuthTag()]);

    fs.writeFileSync(payloadPath, toBase64Url(packed));
    fs.writeFileSync(tokenPath, `${token}\n`);

    console.log('Panel sealed: assets/app.dat');
    console.log(`Private address (keep it secret): ${SITE_URL}#!${token}`);
    if (renewed) console.log('New private address generated: the previous one stops working and backups made with it can no longer be restored.');
    if (password.length < RECOMMENDED_PASSWORD_LENGTH) console.log(`Weak password: use ${RECOMMENDED_PASSWORD_LENGTH} or more characters.`);
}

main().catch(error => {
    console.error(error.message);
    process.exit(1);
});
// Created by: @xorodev (CipherCoreDev). 2026