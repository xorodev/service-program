(() => {
    'use strict';

    const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
    const HEADER_END = SIGNATURE.length + 25;
    const ITXT_TYPE = 'iTXt';
    const encoder = new TextEncoder();

    const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) {
            value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        }
        return value >>> 0;
    });

    function crc32(bytes) {
        let crc = 0xffffffff;
        bytes.forEach(byte => {
            crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
        });
        return (crc ^ 0xffffffff) >>> 0;
    }

    function concat(parts) {
        const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
        let offset = 0;
        parts.forEach(part => {
            output.set(part, offset);
            offset += part.length;
        });
        return output;
    }

    function buildChunk(type, data) {
        const body = concat([encoder.encode(type), data]);
        const chunk = new Uint8Array(body.length + 8);
        const view = new DataView(chunk.buffer);
        view.setUint32(0, data.length);
        chunk.set(body, 4);
        view.setUint32(chunk.length - 4, crc32(body));
        return chunk;
    }

    function buildTextChunk(keyword, text) {
        return buildChunk(ITXT_TYPE, concat([encoder.encode(keyword), Uint8Array.of(0, 0, 0, 0, 0), encoder.encode(text)]));
    }

    function isPng(bytes) {
        return bytes.length > HEADER_END && SIGNATURE.every((value, index) => bytes[index] === value);
    }

    async function embed(blob, entries) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (!isPng(bytes)) return blob;
        const chunks = Object.entries(entries).map(([keyword, text]) => buildTextChunk(keyword, text));
        return new Blob([concat([bytes.slice(0, HEADER_END), ...chunks, bytes.slice(HEADER_END)])], { type: blob.type });
    }

    ServiceProgram.pngMetadata = Object.freeze({ embed });
})();
// Created by: @xorodev (CipherCoreDev). 2026