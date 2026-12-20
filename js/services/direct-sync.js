(() => {
    'use strict';

    const { remoteLink } = ServiceProgram;

    const Phase = Object.freeze({ IDLE: 'idle', WAITING: 'waiting', CONNECTING: 'connecting', CONNECTED: 'connected' });
    const Outcome = Object.freeze({ ACCEPTED: 'accepted', DECLINED: 'declined', INVALID: 'invalid', BUSY: 'busy', TIMEOUT: 'timeout', CLOSED: 'closed', FAILED: 'failed' });
    const Failure = Object.freeze({ CODE: 'code', KEY: 'key', EXPIRED: 'expired', FAILED: 'failed' });
    const Reason = Object.freeze({ FAILED: 'failed', LOST: 'lost' });
    const OPS = Object.freeze({ HELLO: 'hello', PUSH: 'push' });
    const OFFER_MARK = 'SPR1.';
    const ANSWER_MARK = 'SPR2.';
    const ANSWER_PATTERN = /^SPR2\.[A-Za-z0-9_-]+$/;
    const NO_SECRET = '';
    const CONNECT_TIMEOUT_MS = 45000;
    const PUSH_TIMEOUT_MS = 180000;
    const MIN_ANSWER_LENGTH = 60;
    const OUTCOMES = new Set(Object.values(Outcome));

    function isSupported() {
        return Boolean(window.RTCPeerConnection && window.CompressionStream && window.DecompressionStream && window.crypto?.subtle && window.isSecureContext);
    }

    function tokensFrom(text, mark) {
        const source = String(text || '');
        const start = source.indexOf(mark);
        return start < 0 ? [] : source.slice(start).split(/\s+/).filter(Boolean);
    }

    function parseInvite(text) {
        const code = remoteLink.findOfferCode(text);
        if (code === null) return { code: null, key: null };
        const tokens = tokensFrom(text, OFFER_MARK);
        let used = '';
        let index = 0;
        while (index < tokens.length && used.length < code.length) {
            used += tokens[index];
            index += 1;
        }
        return { code, key: remoteLink.findKey(tokens.slice(index).join(' '), remoteLink.PASSKEY_LENGTH) };
    }

    function findAnswer(text) {
        const tokens = tokensFrom(text, ANSWER_MARK);
        for (let count = tokens.length; count > 0; count -= 1) {
            const candidate = tokens.slice(0, count).join('');
            if (ANSWER_PATTERN.test(candidate) && candidate.length > MIN_ANSWER_LENGTH) return candidate;
        }
        return null;
    }

    function failureOf(error) {
        if (error?.message === 'expired') return Failure.EXPIRED;
        if (error?.message === 'invalid-code') return Failure.CODE;
        if (error?.name === 'OperationError' || error?.name === 'InvalidCharacterError') return Failure.KEY;
        return Failure.FAILED;
    }

    function createSession({ onPhase, onIncoming }) {
        let phase = Phase.IDLE;
        let channel = null;
        let host = null;
        let controller = null;
        let closing = false;
        let receiving = false;
        let connectTimer = null;

        function setPhase(next, reason = null) {
            if (phase === next) return;
            phase = next;
            onPhase(next, reason);
        }

        function release() {
            clearTimeout(connectTimer);
            connectTimer = null;
            const previousHost = host;
            const previousController = controller;
            host = null;
            controller = null;
            channel = null;
            closing = true;
            try {
                previousHost?.close();
                previousController?.close();
            } finally {
                closing = false;
            }
        }

        function lost() {
            if (closing) return;
            const wasConnected = phase === Phase.CONNECTED;
            release();
            setPhase(Phase.IDLE, wasConnected ? Reason.LOST : Reason.FAILED);
        }

        async function handle(op, args) {
            if (op === OPS.HELLO) return true;
            if (op !== OPS.PUSH) throw new Error('unknown-op');
            if (receiving) return { outcome: Outcome.BUSY };
            receiving = true;
            try {
                const outcome = await onIncoming(args?.data);
                return { outcome: OUTCOMES.has(outcome) ? outcome : Outcome.FAILED };
            } finally {
                receiving = false;
            }
        }

        function attach(opened) {
            clearTimeout(connectTimer);
            connectTimer = null;
            channel = opened;
            channel.setHandler(handle);
            setPhase(Phase.CONNECTED);
        }

        function waitForConnection() {
            clearTimeout(connectTimer);
            connectTimer = setTimeout(() => {
                if (phase === Phase.CONNECTING) lost();
            }, CONNECT_TIMEOUT_MS);
        }

        function close() {
            release();
            setPhase(Phase.IDLE);
        }

        async function startHost() {
            release();
            const passkey = remoteLink.generateKey(remoteLink.PASSKEY_LENGTH);
            const current = remoteLink.createHost({ onOpen: attach, onClose: lost });
            host = current;
            try {
                const { code, expiresAt } = await current.start({ passkey, secret: NO_SECRET });
                if (host !== current) return null;
                setPhase(Phase.WAITING);
                return { code, key: remoteLink.formatKey(passkey), expiresAt };
            } catch (error) {
                if (host === current) release();
                throw error;
            }
        }

        async function acceptAnswer(text) {
            const code = findAnswer(text);
            if (code === null) return Failure.CODE;
            if (host === null) return Failure.EXPIRED;
            setPhase(Phase.CONNECTING);
            waitForConnection();
            try {
                await host.accept(code);
                return null;
            } catch (error) {
                clearTimeout(connectTimer);
                setPhase(Phase.WAITING);
                return failureOf(error);
            }
        }

        async function join(text, keyText) {
            const invite = parseInvite(text);
            if (invite.code === null) return { failure: Failure.CODE };
            const key = invite.key || remoteLink.findKey(keyText, remoteLink.PASSKEY_LENGTH);
            if (key === null) return { failure: Failure.KEY };
            release();
            const current = remoteLink.createController({ onOpen: attach, onClose: lost });
            controller = current;
            try {
                const answer = await current.join({ code: invite.code, passkey: key, secret: NO_SECRET });
                if (controller !== current) return { failure: Failure.FAILED };
                setPhase(Phase.CONNECTING);
                waitForConnection();
                return { answer };
            } catch (error) {
                if (controller === current) release();
                return { failure: failureOf(error) };
            }
        }

        async function send(data) {
            if (channel === null) return Outcome.CLOSED;
            try {
                const reply = await channel.request(OPS.PUSH, { data }, PUSH_TIMEOUT_MS);
                return OUTCOMES.has(reply?.outcome) ? reply.outcome : Outcome.FAILED;
            } catch (error) {
                if (error?.code === 'timeout') return Outcome.TIMEOUT;
                if (error?.code === 'closed') return Outcome.CLOSED;
                return Outcome.FAILED;
            }
        }

        return Object.freeze({ phase: () => phase, startHost, acceptAnswer, join, send, close });
    }

    ServiceProgram.directSync = Object.freeze({ Phase, Outcome, Failure, Reason, isSupported, parseInvite, findAnswer, createSession });
})();
// Created by: @xorodev (CipherCoreDev). 2026