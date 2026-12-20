(() => {
    'use strict';

    const { clipboard, remoteLink, remoteHost, diagnostics } = ServiceProgram;

    const SESSION_MAX_MS = 60 * 60 * 1000;
    const TICK_MS = 1000;
    const BANNER_SETTLE_MS = 420;
    const STATUS_MIN_MS = 4000;
    const STATUS_MAX_MS = 10000;
    const STATUS_MS_PER_CHARACTER = 60;
    const VIEWS = Object.freeze(['intro', 'share', 'consent', 'active']);
    const MESSAGES = Object.freeze({
        offlineShare: '¡Se perdió la conexión a internet! Necesita estar en línea para conectar con soporte...',
        generating: 'Generando el código... ¡Esto puede tardar unos segundos!',
        generateFailed: 'No se pudo generar el código. ¡Verifique su conexión e inténtelo de nuevo!',
        copied: 'Copiado. Envíelo a soporte.',
        copyFailed: 'No se pudo copiar. Mantenga presionado el código para copiarlo.',
        copiedPasskey: 'Clave copiada. ¡Envíela a soporte por otro medio!',
        copiedSecret: 'Clave secreta copiada. ¡Envíela a soporte por otro medio!',
        copyKeyFailed: 'No se pudo copiar. Mantenga presionada la clave para copiarla.',
        emptyAnswer: '¡Pegue primero el código de respuesta que le envió soporte!',
        connecting: 'Conectando con soporte...',
        invalidAnswer: 'El código de respuesta no es válido o no corresponde a esta sesión. ¡Revise que lo copió completo!',
        expired: 'El código venció. ¡Presione «Restablecer» para generar uno nuevo!',
        resetPasskey: 'Clave restablecida. Soporte necesitará más adelante el código y la clave renovados.',
        resetSecret: 'Clave secreta restablecida. Soporte necesitará más adelante el código y la clave secreta renovados.'
    });

    let dialog = null;
    let confirmDialog = null;
    let elements = null;
    let banner = null;
    let host = null;
    let passkey = '';
    let secret = '';
    let expiresAt = 0;
    let countdownTimer = null;
    let sessionTimer = null;
    let bannerTimer = null;
    let channel = null;
    let activeSince = 0;

    function log(kind, text) {
        if (diagnostics) diagnostics.log(kind, text);
    }

    function template() {
        return `
        <form class="report-form" method="dialog" novalidate>
            <header class="report-header">
                <div>
                    <h2 id="remote-title">Asistencia remota</h2>
                    <p>Permita que soporte le ayude a distancia, solo con su autorización.</p>
                </div>
                <button type="button" class="report-close" data-remote-close aria-label="Cerrar" title="Cerrar">
                    <svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>
                </button>
            </header>
            <div class="report-content remote-content">
                <section class="remote-view" data-view="intro">
                    <p class="remote-text">Soporte podrá ver y utilizar su sesión para resolver el problema junto a usted.</p>
                    <ul class="remote-list">
                        <li>Requiere conexión a internet en su dispositivo.</li>
                        <li>Nadie puede entrar sin su código, su clave y la clave secreta.</li>
                        <li>Soporte no ve nada hasta que usted presione «Permitir».</li>
                        <li>Una barra visible le avisa mientras dure la asistencia y puede finalizarla cuando quiera.</li>
                        <li>Las claves no se guardan: Al cerrar o recargar la página finaliza la asistencia remota.</li>
                    </ul>
                    <div class="remote-offline" role="status" data-offline-notice hidden>
                        <svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 4-2.4"></path><path d="M10 5.1a15 15 0 0 1 12 3.7"></path><path d="M5 12.9a10 10 0 0 1 3-1.9"></path><path d="M13 10.2a10 10 0 0 1 6 2.7"></path><path d="M8.5 16.4a5 5 0 0 1 7 0"></path><path d="M12 20h.01"></path><path d="M3 3l18 18"></path></svg>
                        <p><strong>¡Sin conexión a internet!</strong> No se generarán el código ni las claves hasta que vuelva a estar en línea. Revise su conexión y se habilitará el botón automáticamente...</p>
                    </div>
                    <button type="button" class="report-send report-send--mail remote-wide" data-action="generate"><span>¡Generar código!</span></button>
                </section>
                <section class="remote-view" data-view="share" hidden>
                    <p class="remote-step"><strong>1.</strong> Envíe este código de sesión a soporte:</p>
                    <textarea id="remote-code" class="remote-code" rows="4" readonly placeholder="Generando el código... aparecerá aquí en unos segundos." aria-label="Código de sesión" spellcheck="false"></textarea>
                    <button type="button" class="report-send report-send--copy remote-wide" data-action="copy-code"><span>¡Copiar código!</span></button>
                    <p class="remote-step"><strong>2.</strong> Envíe estas claves a soporte:</p>
                    <div class="remote-keys">
                        <div class="remote-key">
                            <span>Clave:</span>
                            <strong id="remote-passkey"></strong>
                            <div class="remote-key-actions">
                                <button type="button" class="remote-key-button" data-action="copy-passkey">¡Copiar!</button>
                                <button type="button" class="remote-key-button" data-action="reset-passkey">Restablecer aquí</button>
                            </div>
                        </div>
                        <div class="remote-key">
                            <span>Clave secreta:</span>
                            <strong id="remote-secret"></strong>
                            <div class="remote-key-actions">
                                <button type="button" class="remote-key-button" data-action="copy-secret">¡Copiar!</button>
                                <button type="button" class="remote-key-button" data-action="reset-secret">Restablecer aquí</button>
                            </div>
                        </div>
                    </div>
                    <p class="remote-step"><strong>3.</strong> Pegue aquí el código de respuesta que soporte le enviará:</p>
                    <textarea id="remote-answer" class="remote-code" rows="2" placeholder="Pegue aquí el código de respuesta que le envió soporte..." autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Código de respuesta"></textarea>
                    <button type="button" class="report-send report-send--whatsapp remote-wide" data-action="connect"><span>¡Conectarse!</span></button>
                    <div id="remote-status" class="report-status" role="status" aria-live="polite" hidden></div>
                    <p id="remote-expiry" class="remote-meta"></p>
                    <button type="button" class="report-send report-send--copy remote-wide" data-action="cancel"><span>Cancelar y borrar claves</span></button>
                </section>
                <section class="remote-view" data-view="consent" hidden>
                    <h3 class="remote-heading">Soporte quiere conectarse...</h3>
                    <p class="remote-text">Si lo permite, soporte podrá ver su pantalla, utilizar la herramienta y modificar o borrar los datos guardados en este dispositivo.</p>
                    <p class="remote-text">¡Permita el acceso solo si usted pidió esta ayuda!</p>
                    <div class="remote-pair">
                        <button type="button" class="report-send report-send--copy" data-action="deny"><span>Rechazar solicitud</span></button>
                        <button type="button" class="report-send report-send--whatsapp" data-action="allow"><span>¡Permitir!</span></button>
                    </div>
                </section>
                <section class="remote-view" data-view="active" hidden>
                    <h3 class="remote-heading">¡Asistencia remota activa!</h3>
                    <p class="remote-text">Soporte está conectado a su sesión. Puede finalizar la asistencia cuando quiera.</p>
                    <p id="remote-elapsed" class="remote-meta"></p>
                    <button type="button" class="report-send remote-danger remote-wide" data-action="finish"><span>¡Finalizar asistencia!</span></button>
                </section>
            </div>
        </form>`;
    }

    function createDialog() {
        const element = document.createElement('dialog');
        element.id = 'remote-dialog';
        element.className = 'report-dialog remote-dialog';
        element.setAttribute('aria-labelledby', 'remote-title');
        element.dataset.noSwipe = '';
        element.innerHTML = template();
        return element;
    }

    function createConfirmDialog() {
        const element = document.createElement('dialog');
        element.id = 'remote-confirm';
        element.className = 'report-dialog remote-dialog remote-confirm';
        element.setAttribute('aria-labelledby', 'remote-confirm-title');
        element.dataset.noSwipe = '';
        element.innerHTML = `
        <form class="report-form" method="dialog" novalidate>
            <header class="report-header">
                <div>
                    <h2 id="remote-confirm-title">¿Cancelar la asistencia?</h2>
                    <p>Soporte dejará de ver y controlar su sesión.</p>
                </div>
            </header>
            <div class="report-content remote-content">
                <p class="remote-text">Si cancela ahora, la conexión se cerrará y las claves dejarán de funcionar. Para recibir ayuda de nuevo tendrá que generar un código nuevo.</p>
                <div class="remote-pair">
                    <button type="button" class="report-send report-send--copy" data-confirm="keep"><span>Seguir con la asistencia</span></button>
                    <button type="button" class="report-send remote-danger" data-confirm="end"><span>¡Sí, cancelar!</span></button>
                </div>
            </div>
        </form>`;
        element.addEventListener('click', event => {
            const choice = event.target.closest('[data-confirm]');
            if (choice) {
                const ends = choice.dataset.confirm === 'end';
                element.close();
                if (ends) endByUser();
                return;
            }
            if (event.target === element) element.close();
        });
        element.addEventListener('close', () => {
            if (!dialog || !dialog.open) lockScroll(false);
        });
        return element;
    }

    function askFinish() {
        if (!activeSince) {
            finish();
            return;
        }
        if (!confirmDialog) {
            confirmDialog = createConfirmDialog();
            document.body.append(confirmDialog);
        }
        if (confirmDialog.open) return;
        lockScroll(true);
        confirmDialog.showModal();
        confirmDialog.querySelector('[data-confirm="keep"]').focus();
    }

    function endByUser() {
        finish();
        notify('Asistencia cancelada. Soporte ya no tiene acceso a su sesión.');
    }

    function notify(message) {
        if (ServiceProgram.toast) ServiceProgram.toast.show(message);
    }

    function createBanner() {
        const element = document.createElement('div');
        element.className = 'remote-banner';
        element.setAttribute('role', 'status');
        element.hidden = true;
        element.innerHTML = '<div class="remote-banner-body"><span class="remote-banner-dot" aria-hidden="true"></span><div class="remote-banner-content"><span class="remote-banner-text">Asistencia remota activa: Soporte puede ver y controlar su sesión.</span><button type="button" class="remote-banner-min" aria-label="Ocultar aviso" title="Ocultar aviso"><svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg></button><button type="button" class="remote-banner-end">¡Finalizar!</button></div></div>';
        const body = element.querySelector('.remote-banner-body');
        element.querySelector('.remote-banner-end').addEventListener('click', askFinish);
        element.querySelector('.remote-banner-min').addEventListener('click', event => {
            event.stopPropagation();
            collapseBanner(element, true);
        });
        body.addEventListener('click', () => {
            if (element.hasAttribute('data-collapsed')) collapseBanner(element, false);
        });
        body.addEventListener('keydown', event => {
            if (!element.hasAttribute('data-collapsed') || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            collapseBanner(element, false);
        });
        return element;
    }

    function collapseBanner(element, collapsed) {
        const body = element.querySelector('.remote-banner-body');
        const content = body.querySelector('.remote-banner-content');
        clearTimeout(bannerTimer);
        if (element.hidden) {
            body.style.height = '';
            if (!collapsed) delete element.dataset.collapsed;
            return;
        }
        body.style.height = `${body.offsetHeight}px`;
        if (collapsed) {
            element.dataset.collapsed = '';
            body.setAttribute('role', 'button');
            body.setAttribute('aria-label', 'Mostrar aviso de asistencia remota');
            body.tabIndex = 0;
            void body.offsetHeight;
            body.style.height = '';
            return;
        }
        delete element.dataset.collapsed;
        body.removeAttribute('role');
        body.removeAttribute('aria-label');
        body.removeAttribute('tabindex');
        const target = content.offsetHeight + 2;
        void body.offsetHeight;
        body.style.height = `${target}px`;
        bannerTimer = setTimeout(() => {
            body.style.height = '';
        }, BANNER_SETTLE_MS);
    }

    function lockScroll(locked) {
        const root = document.documentElement;
        if (locked) root.style.setProperty('--scrollbar-width', `${window.innerWidth - root.clientWidth}px`);
        root.classList.toggle('report-open', locked);
    }

    function showView(name) {
        VIEWS.forEach(view => {
            dialog.querySelector(`[data-view="${view}"]`).hidden = view !== name;
        });
    }

    let statusTimer = null;

    function hideStatus() {
        clearTimeout(statusTimer);
        elements.status.hidden = true;
    }

    function setStatus(message, tone) {
        const { status } = elements;
        clearTimeout(statusTimer);
        status.hidden = !message;
        status.replaceChildren();
        if (tone) status.dataset.tone = tone;
        else delete status.dataset.tone;
        if (!message) return;
        const text = document.createElement('span');
        text.textContent = message;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'report-status-close';
        close.setAttribute('aria-label', 'Cerrar notificación');
        close.title = 'Cerrar notificación';
        close.innerHTML = '<svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
        close.addEventListener('click', hideStatus);
        status.append(text, close);
        if (tone === 'success') statusTimer = setTimeout(hideStatus, Math.min(STATUS_MAX_MS, STATUS_MIN_MS + message.length * STATUS_MS_PER_CHARACTER));
    }

    function formatClock(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }

    function stopTimers() {
        clearInterval(countdownTimer);
        clearTimeout(sessionTimer);
        countdownTimer = null;
        sessionTimer = null;
    }

    function wipe() {
        stopTimers();
        const previous = host;
        host = null;
        channel = null;
        if (previous) previous.close();
        passkey = '';
        secret = '';
        expiresAt = 0;
        activeSince = 0;
        elements.code.value = '';
        elements.answer.value = '';
        elements.passkey.textContent = '';
        elements.secret.textContent = '';
        elements.expiry.textContent = '';
        banner.hidden = true;
        collapseBanner(banner, false);
        setStatus('');
        showView('intro');
    }

    function finish() {
        const wasActive = activeSince > 0;
        wipe();
        if (wasActive) log('state', 'Asistencia remota finalizada');
    }

    function tickShare() {
        const left = expiresAt - Date.now();
        elements.expiry.textContent = left > 0 ? `El código vence en: ${formatClock(left)}` : MESSAGES.expired;
    }

    function tickActive() {
        elements.elapsed.textContent = `Tiempo conectado: ${formatClock(Date.now() - activeSince)}`;
    }

    function onChannelOpen(owner, opened) {
        if (host !== owner) {
            opened.close();
            return;
        }
        channel = opened;
        stopTimers();
        showView('consent');
        if (!dialog.open) {
            lockScroll(true);
            dialog.showModal();
        }
    }

    function onChannelClose(owner) {
        if (host !== owner) return;
        const wasActive = activeSince > 0;
        wipe();
        log('state', wasActive ? 'Asistencia remota finalizada' : 'Asistencia remota rechazada o interrumpida');
        if (confirmDialog && confirmDialog.open) confirmDialog.close();
        if (wasActive) notify('La asistencia remota terminó.');
    }

    async function begin() {
        stopTimers();
        elements.code.value = '';
        elements.passkey.textContent = remoteLink.formatKey(passkey);
        elements.secret.textContent = remoteLink.formatKey(secret);
        elements.expiry.textContent = '';
        setStatus(MESSAGES.generating);
        showView('share');
        const previous = host;
        const current = remoteLink.createHost({ onOpen: opened => onChannelOpen(current, opened), onClose: () => onChannelClose(current) });
        host = current;
        if (previous) previous.close();
        try {
            const result = await current.start({ passkey, secret });
            if (host !== current) return;
            expiresAt = result.expiresAt;
            elements.code.value = result.code;
            setStatus('');
            tickShare();
            countdownTimer = setInterval(tickShare, TICK_MS);
        } catch (error) {
            if (host !== current) return;
            host = null;
            current.close();
            setStatus(MESSAGES.generateFailed, 'error');
        }
    }

    function generate() {
        if (!navigator.onLine) {
            paintConnection();
            return Promise.resolve();
        }
        passkey = remoteLink.generateKey(remoteLink.PASSKEY_LENGTH);
        secret = remoteLink.generateKey(remoteLink.SECRET_LENGTH);
        log('state', 'Asistencia remota: Código generado');
        return begin();
    }

    async function copyCode() {
        const copied = elements.code.value ? await clipboard.copyText(elements.code.value) : false;
        setStatus(copied ? MESSAGES.copied : MESSAGES.copyFailed, copied ? 'success' : 'error');
    }

    async function copyKey(value, successMessage) {
        const copied = value ? await clipboard.copyText(remoteLink.formatKey(value)) : false;
        setStatus(copied ? successMessage : MESSAGES.copyKeyFailed, copied ? 'success' : 'error');
    }

    async function connect() {
        const answer = elements.answer.value.trim();
        if (!answer) {
            setStatus(MESSAGES.emptyAnswer, 'error');
            return;
        }
        if (!host) return;
        if (Date.now() > expiresAt) {
            setStatus(MESSAGES.expired, 'error');
            return;
        }
        setStatus(MESSAGES.connecting);
        try {
            await host.accept(answer);
        } catch (error) {
            setStatus(MESSAGES.invalidAnswer, 'error');
        }
    }

    function resetPasskey() {
        passkey = remoteLink.generateKey(remoteLink.PASSKEY_LENGTH);
        log('state', 'Asistencia remota: Clave restablecida');
        return begin().then(() => setStatus(MESSAGES.resetPasskey, 'success'));
    }

    function resetSecret() {
        secret = remoteLink.generateKey(remoteLink.SECRET_LENGTH);
        log('state', 'Asistencia remota: Clave secreta restablecida');
        return begin().then(() => setStatus(MESSAGES.resetSecret, 'success'));
    }

    function allow() {
        if (!channel) return;
        channel.setHandler(remoteHost.handle);
        activeSince = Date.now();
        collapseBanner(banner, false);
        banner.hidden = false;
        tickActive();
        countdownTimer = setInterval(tickActive, TICK_MS);
        sessionTimer = setTimeout(() => {
            finish();
            notify('La asistencia remota terminó por tiempo.');
        }, SESSION_MAX_MS);
        showView('active');
        if (dialog.open) dialog.close();
        log('state', 'Asistencia remota iniciada');
    }

    function deny() {
        log('state', 'Asistencia remota rechazada');
        wipe();
    }

    function bind() {
        dialog.addEventListener('click', event => {
            if (event.target === dialog || event.target.closest('[data-remote-close]')) dialog.close();
            const action = event.target.closest('[data-action]');
            if (!action) return;
            const handlers = {
                generate,
                'copy-code': copyCode,
                'copy-passkey': () => copyKey(passkey, MESSAGES.copiedPasskey),
                'copy-secret': () => copyKey(secret, MESSAGES.copiedSecret),
                connect,
                'reset-passkey': resetPasskey,
                'reset-secret': resetSecret,
                cancel: finish,
                allow,
                deny,
                finish: askFinish
            };
            const run = handlers[action.dataset.action];
            if (run) ServiceProgram.pending.run(action, async () => run());
        });
        dialog.addEventListener('close', () => lockScroll(false));
        dialog.addEventListener('cancel', event => {
            if (elements.consent.hidden) {
                lockScroll(false);
                return;
            }
            event.preventDefault();
        });
        window.addEventListener('pagehide', () => {
            if (host) host.close();
        });
    }

    function paintConnection() {
        if (!elements) return;
        const online = navigator.onLine;
        elements.offlineNotice.hidden = online;
        elements.generate.disabled = !online;
    }

    function onConnectionChange() {
        paintConnection();
        if (!elements || elements.consent.hidden === false || activeSince > 0) return;
        const sharing = !dialog.querySelector('[data-view="share"]').hidden;
        if (!sharing) return;
        if (!navigator.onLine) setStatus(MESSAGES.offlineShare, 'error');
        else hideStatus();
    }

    function ensure() {
        if (dialog) return;
        dialog = createDialog();
        banner = createBanner();
        document.body.append(dialog, banner);
        elements = {
            code: dialog.querySelector('#remote-code'),
            answer: dialog.querySelector('#remote-answer'),
            passkey: dialog.querySelector('#remote-passkey'),
            secret: dialog.querySelector('#remote-secret'),
            status: dialog.querySelector('#remote-status'),
            expiry: dialog.querySelector('#remote-expiry'),
            elapsed: dialog.querySelector('#remote-elapsed'),
            consent: dialog.querySelector('[data-view="consent"]'),
            offlineNotice: dialog.querySelector('[data-offline-notice]'),
            generate: dialog.querySelector('[data-action="generate"]')
        };
        bind();
        paintConnection();
        window.addEventListener('online', onConnectionChange);
        window.addEventListener('offline', onConnectionChange);
    }

    function open() {
        if (!supported()) return false;
        ensure();
        const reportDialog = document.getElementById('report-dialog');
        if (reportDialog && reportDialog.open) reportDialog.close();
        if (dialog.open) return true;
        lockScroll(true);
        dialog.showModal();
        return true;
    }

    function supported() {
        return typeof HTMLDialogElement !== 'undefined' && Boolean(window.RTCPeerConnection && window.CompressionStream && window.isSecureContext);
    }

    ServiceProgram.remoteDialog = Object.freeze({ open, supported });
})();
// Created by: @xorodev (CipherCoreDev). 2026