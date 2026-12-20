(() => {
    'use strict';

    const { SYNC } = ServiceProgram.programConfig;
    const { directSync, qrCode, qrScanner, clipboard, pending: pendingButton } = ServiceProgram;
    const { Phase, Outcome, Failure, Reason } = directSync;

    const VIEWS = Object.freeze(['start', 'host', 'join', 'connected']);
    const TICK_MS = 1000;
    const SCAN_STOP_LABEL = '¡Detener la cámara!';
    const SCAN_LABELS = Object.freeze({ answer: 'Escanear respuesta', offer: 'Escanear con la cámara' });
    const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

    const FAILURE_MESSAGES = Object.freeze({
        [Failure.CODE]: ['El código no es válido', 'Revise que lo copió completo, sin cortes ni espacios de más, e inténtelo de nuevo...'],
        [Failure.KEY]: ['La clave no coincide', 'Revise la clave o que el código sea de esta misma conexión. Si ya venció, cree una nueva...'],
        [Failure.EXPIRED]: ['El código venció', 'Cree una conexión nueva en el dispositivo que muestra el código!'],
        [Failure.FAILED]: ['No fue posible conectar', 'Cierre esta conexión, cree una nueva e inténtelo otra vez.']
    });
    const REASON_MESSAGES = Object.freeze({
        [Reason.FAILED]: ['No se pudo establecer la conexión', 'Verifique que ambos dispositivos estén en la misma red Wi-Fi o unidos por cable con «Anclaje USB», y que la red no bloquee la conexión entre dispositivos. Si no funciona, utilice «Archivo con logotipo» y pase el archivo por cable USB.'],
        [Reason.LOST]: ['Se perdió la conexión', 'El otro dispositivo se desconectó o salió de la red. ¡Vuelva a conectarlos para seguir sincronizando!']
    });
    const OUTCOME_MESSAGES = Object.freeze({
        [Outcome.ACCEPTED]: ['success', '¡Datos enviados!', 'El otro dispositivo confirmó y reemplazó sus datos por los de este dispositivo.'],
        [Outcome.DECLINED]: ['error', 'El otro dispositivo no los aceptó', 'No se cambió nada en el otro dispositivo.'],
        [Outcome.INVALID]: ['error', 'El otro dispositivo no pudo leer los datos', 'Actualice la página o la aplicación en ambos dispositivos e inténtelo de nuevo...'],
        [Outcome.BUSY]: ['error', 'El otro dispositivo está ocupado', 'Está revisando otros datos. Inténtelo de nuevo en un momento...'],
        [Outcome.TIMEOUT]: ['error', 'El otro dispositivo no respondió a tiempo', 'Tiene que revisar la pantalla del dispositivo e inténtelo de nuevo...'],
        [Outcome.CLOSED]: ['error', 'Se cerró la conexión', 'Los datos no se enviaron. Vuelva a conectar los dispositivos...'],
        [Outcome.FAILED]: ['error', 'No se pudieron aplicar los datos', 'El otro dispositivo no pudo aplicarlos. Inténtelo de nuevo...']
    });
    const UNSUPPORTED = ['Conexión directa no disponible', 'Este navegador no permite la conexión directa entre dispositivos. Utilice «Enviar» y «Recibir».'];
    const OFFLINE_STATUS = ['¡Se perdió la conexión de red!', 'Sin red, los dispositivos no pueden encontrarse entre sí. Vuelva a conectarse a la red Wi-Fi o al cable e inténtelo de nuevo...'];
    const INCOMING = ['¡El otro dispositivo quiere enviarle datos!', 'Revise el resumen y decida si desea reemplazar los datos de este dispositivo.'];

    const icon = paths => `<svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    const ICONS = Object.freeze({
        link: icon('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"></path><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"></path>'),
        join: icon('<rect x="3" y="4" width="18" height="12" rx="2"></rect><path d="M8 20h8M12 16v4"></path>'),
        camera: icon('<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"></path><circle cx="12" cy="13" r="3.5"></circle>'),
        copy: icon('<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path>'),
        send: icon('<path d="M4 12l16-8-6 16-3-7z"></path>'),
        check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"></path>'),
        off: icon('<path d="M6 6l12 12"></path><path d="M18 6L6 18"></path>')
    });

    let root = null;
    let context = null;
    let session = null;
    let camera = null;
    let cameraKind = '';
    let cameraToken = 0;
    let expiresAt = 0;
    let countdown = null;
    let incomingDecision = null;
    let hostCode = '';
    let hostKey = '';
    let answerCode = '';
    let lastRejected = '';
    let incomingData = null;

    function template() {
        return `
        <section class="direct-view" data-view="start">
            <p class="sync-lead">Conecte dos dispositivos (celular, tableta o computadora) para pasar todos los datos y el logotipo, sin cargar nada a internet. Ambos deben estar en la misma red Wi-Fi, o unidos por cable con «Anclaje USB» o «Compartir internet por USB».</p>
            <div class="remote-offline" role="status" data-slot="offline" hidden>
                <svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 4-2.4"></path><path d="M10 5.1a15 15 0 0 1 12 3.7"></path><path d="M5 12.9a10 10 0 0 1 3-1.9"></path><path d="M13 10.2a10 10 0 0 1 6 2.7"></path><path d="M8.5 16.4a5 5 0 0 1 7 0"></path><path d="M12 20h.01"></path><path d="M3 3l18 18"></path></svg>
                <p><strong>¡Sin conexión de red!</strong> No se podrá crear ni unir ninguna conexión hasta que este dispositivo vuelva a tener red, porque los dos dispositivos necesitan encontrarse entre sí, ya sea en la misma red Wi-Fi o unidos por cable con «Anclaje USB». Revise su conexión y se habilitarán los botones automáticamente...</p>
            </div>
            <div class="direct-pair">
                <button type="button" class="report-send report-send--mail" data-direct="host">${ICONS.link}<span>Crear conexión aquí</span></button>
                <button type="button" class="report-send report-send--sms" data-direct="join">${ICONS.join}<span>Unirme a otro dispositivo</span></button>
            </div>
            <p class="direct-hint">Un dispositivo elige «Crear conexión» y el otro «Unirme a otro dispositivo». Después podrán enviar los datos en cualquier dirección, siempre con su confirmación.</p>
        </section>
        <section class="direct-view" data-view="host" hidden>
            <p class="remote-step"><strong>1.</strong> En el otro dispositivo elija «Unirme a otro dispositivo» y escanee este código QR:</p>
            <div class="sync-qr-box" data-slot="host-qr"></div>
            <p class="direct-hint" data-slot="host-qr-note" hidden>El código es demasiado largo para un código QR. Cópielo y envíelo al otro dispositivo, junto con la clave.</p>
            <textarea class="remote-code" rows="3" readonly spellcheck="false" aria-label="Código de conexión" data-slot="host-code"></textarea>
            <div class="remote-key">
                <span>Clave:</span>
                <strong data-slot="host-key"></strong>
                <div class="remote-key-actions">
                    <button type="button" class="remote-key-button" data-direct="copy-key">¡Copiar!</button>
                </div>
            </div>
            <button type="button" class="report-send report-send--copy remote-wide" data-direct="copy-host">${ICONS.copy}<span>¡Copiar código!</span></button>
            <p class="remote-step"><strong>2.</strong> El otro dispositivo le mostrará un código de respuesta. Escanéelo o péguelo aquí:</p>
            <div class="sync-camera" data-camera="answer" hidden>
                <video playsinline muted></video>
                <span class="sync-camera-frame" aria-hidden="true"></span>
            </div>
            <textarea class="remote-code" rows="2" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Pegue aquí el código de respuesta..." aria-label="Código de respuesta" data-slot="answer-input"></textarea>
            <div class="direct-pair">
                <button type="button" class="report-send report-send--mail" data-direct="scan-answer">${ICONS.camera}<span>Escanear respuesta</span></button>
                <button type="button" class="report-send report-send--whatsapp" data-direct="accept-answer">${ICONS.check}<span>¡Conectar!</span></button>
            </div>
            <p class="remote-meta" data-slot="expiry"></p>
            <button type="button" class="report-send report-send--copy remote-wide" data-direct="cancel"><span>Cancelar</span></button>
        </section>
        <section class="direct-view" data-view="join" hidden>
            <div data-slot="join-form" class="direct-view">
                <p class="remote-step"><strong>1.</strong> Escanee el código QR que muestra el otro dispositivo en «Crear conexión», o pegue su código:</p>
                <div class="sync-camera" data-camera="offer" hidden>
                    <video playsinline muted></video>
                    <span class="sync-camera-frame" aria-hidden="true"></span>
                </div>
                <button type="button" class="report-send report-send--mail remote-wide" data-direct="scan-offer">${ICONS.camera}<span>Escanear con la cámara</span></button>
                <textarea class="remote-code" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Pegue aquí el código de conexión..." aria-label="Código de conexión" data-slot="offer-input"></textarea>
                <input type="text" class="remote-code direct-input" spellcheck="false" autocomplete="off" autocapitalize="characters" maxlength="12" placeholder="Clave (solo si no vino con el código QR)" aria-label="Clave de conexión" data-slot="key-input">
                <button type="button" class="report-send report-send--whatsapp remote-wide" data-direct="join-now">${ICONS.link}<span>¡Unirme!</span></button>
            </div>
            <div data-slot="join-answer" class="direct-view" hidden>
                <p class="remote-step"><strong>2.</strong> Muestre este código de respuesta al otro dispositivo (que lo escanee) o envíeselo:</p>
                <div class="sync-qr-box" data-slot="answer-qr"></div>
                <p class="direct-hint" data-slot="answer-qr-note" hidden>El código es demasiado largo para un código QR. Cópielo y envíelo al otro dispositivo.</p>
                <textarea class="remote-code" rows="3" readonly spellcheck="false" aria-label="Código de respuesta" data-slot="answer-code"></textarea>
                <button type="button" class="report-send report-send--copy remote-wide" data-direct="copy-answer">${ICONS.copy}<span>¡Copiar código de respuesta!</span></button>
                <p class="remote-meta">Esperando que el otro dispositivo lo reciba...</p>
            </div>
            <button type="button" class="report-send report-send--copy remote-wide" data-direct="cancel"><span>Cancelar</span></button>
        </section>
        <section class="direct-view" data-view="connected" hidden>
            <h3 class="remote-heading">¡Dispositivos conectados!</h3>
            <p class="remote-text">Puede enviar los datos de este dispositivo al otro. Si el otro dispositivo envía los suyos, aparecerán aquí para que usted decida si los aplica.</p>
            <button type="button" class="report-send report-send--mail remote-wide" data-direct="send">${ICONS.send}<span>Enviar mis datos al otro dispositivo</span></button>
            <div class="sync-found" data-slot="incoming" hidden>
                <p class="sync-found-title">Datos recibidos</p>
                <dl class="sync-summary" data-slot="incoming-summary"></dl>
                <p class="sync-warning">¡Al aplicarlos se reemplazarán los valores actuales de este dispositivo!</p>
                <div class="sync-actions">
                    <button type="button" class="report-send report-send--mail" data-direct="apply">${ICONS.check}<span>¡Reemplazar en este dispositivo!</span></button>
                    <button type="button" class="report-send report-send--copy" data-direct="reject">Rechazar</button>
                </div>
            </div>
            <button type="button" class="report-send remote-danger remote-wide" data-direct="disconnect">${ICONS.off}<span>Desconectar</span></button>
        </section>`;
    }

    function slot(name) {
        return root.querySelector(`[data-slot="${name}"]`);
    }

    function showView(name) {
        VIEWS.forEach(view => {
            root.querySelector(`[data-view="${view}"]`).hidden = view !== name;
        });
    }

    function formatClock(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    }

    function stopCountdown() {
        clearInterval(countdown);
        countdown = null;
        slot('expiry').textContent = '';
    }

    function startCountdown() {
        stopCountdown();
        const update = () => {
            const left = expiresAt - Date.now();
            if (left <= 0) {
                resetAll();
                context.showStatus('error', ...FAILURE_MESSAGES[Failure.EXPIRED]);
                return;
            }
            slot('expiry').textContent = `El código vence en: ${formatClock(left)}`;
        };
        countdown = setInterval(update, TICK_MS);
        update();
    }

    function stopCamera() {
        cameraToken += 1;
        if (camera !== null) camera.stop();
        camera = null;
        cameraKind = '';
        root.querySelectorAll('[data-camera]').forEach(box => {
            box.hidden = true;
        });
        Object.entries(SCAN_LABELS).forEach(([kind, label]) => {
            root.querySelector(`[data-direct="scan-${kind}"] span`).textContent = label;
        });
    }

    function renderQr(box, note, text) {
        const canvas = qrCode.render(text, SYNC.DISPLAY_PX);
        if (canvas === null) {
            box.replaceChildren();
            box.hidden = true;
            note.hidden = false;
            return;
        }
        canvas.className = 'sync-qr';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Código QR de conexión');
        box.replaceChildren(canvas);
        box.hidden = false;
        note.hidden = true;
    }

    function settleIncoming(outcome) {
        const settle = incomingDecision;
        incomingDecision = null;
        incomingData = null;
        slot('incoming').hidden = true;
        if (settle !== null) settle(outcome);
    }

    function resetAll() {
        stopCamera();
        stopCountdown();
        settleIncoming(Outcome.CLOSED);
        session.close();
        hostCode = '';
        hostKey = '';
        answerCode = '';
        lastRejected = '';
        slot('host-code').value = '';
        slot('host-key').textContent = '';
        slot('host-qr').replaceChildren();
        slot('answer-input').value = '';
        slot('offer-input').value = '';
        slot('key-input').value = '';
        slot('answer-code').value = '';
        slot('answer-qr').replaceChildren();
        slot('join-form').hidden = false;
        slot('join-answer').hidden = true;
        showView('start');
    }

    function handlePhase(phase, reason) {
        if (phase === Phase.CONNECTED) {
            stopCamera();
            stopCountdown();
            showView('connected');
            context.activate();
            context.showStatus('success', '¡Conexión establecida!', 'Los dos dispositivos ya están conectados. Elija qué datos desea enviar.');
            return;
        }
        if (phase === Phase.IDLE && reason !== null) {
            const message = REASON_MESSAGES[reason];
            resetAll();
            context.showStatus('error', ...message);
        }
    }

    async function handleIncoming(data) {
        if (incomingDecision !== null) return Outcome.BUSY;
        const clean = await context.validate(data);
        if (clean === null) return Outcome.INVALID;
        if (incomingDecision !== null) return Outcome.BUSY;
        return new Promise(resolve => {
            incomingDecision = resolve;
            incomingData = clean;
            context.renderSummary(slot('incoming-summary'), clean);
            slot('incoming').hidden = false;
            context.activate();
            context.showStatus('success', ...INCOMING);
            slot('incoming').scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
        });
    }

    function applyIncoming() {
        if (incomingData === null) return;
        const applied = context.apply(incomingData);
        settleIncoming(applied ? Outcome.ACCEPTED : Outcome.FAILED);
        if (applied) context.showStatus('success', '¡Datos aplicados!', 'Este dispositivo ya tiene los datos del otro dispositivo.');
    }

    function rejectIncoming() {
        settleIncoming(Outcome.DECLINED);
        context.showStatus('success', 'Datos rechazados', 'No se cambió nada en este dispositivo.');
    }

    function paintConnection() {
        const online = navigator.onLine;
        slot('offline').hidden = online;
        root.querySelectorAll('[data-direct="host"], [data-direct="join"]').forEach(button => {
            button.disabled = !online;
        });
    }

    function blockedOffline() {
        if (navigator.onLine) return false;
        paintConnection();
        context.showStatus('error', ...OFFLINE_STATUS);
        return true;
    }

    function onConnectionChange() {
        paintConnection();
        const pairing = !root.querySelector('[data-view="host"]').hidden || !root.querySelector('[data-view="join"]').hidden;
        if (!pairing) return;
        if (navigator.onLine) context.hideStatus();
        else context.showStatus('error', ...OFFLINE_STATUS);
    }

    async function startHost() {
        if (blockedOffline()) return;
        context.hideStatus();
        slot('host-code').value = 'Generando el código...';
        showView('host');
        let invite = null;
        try {
            invite = await session.startHost();
        } catch (error) {
            resetAll();
            context.showStatus('error', 'No se pudo crear la conexión', 'Revise que el navegador permita la conexión directa e inténtelo de nuevo.');
            return;
        }
        if (invite === null) return;
        hostCode = invite.code;
        hostKey = invite.key;
        expiresAt = invite.expiresAt;
        slot('host-code').value = hostCode;
        slot('host-key').textContent = hostKey;
        renderQr(slot('host-qr'), slot('host-qr-note'), `${hostCode}\n${hostKey}`);
        startCountdown();
    }

    function showJoin() {
        if (blockedOffline()) return;
        context.hideStatus();
        showView('join');
    }

    async function acceptAnswer() {
        if (blockedOffline()) return;
        const text = slot('answer-input').value;
        if (!text.trim()) {
            context.showStatus('error', 'Falta el código de respuesta', 'Escanee o pegue primero el código que le muestra el otro dispositivo.');
            return;
        }
        stopCamera();
        const failure = await session.acceptAnswer(text);
        if (failure !== null) {
            context.showStatus('error', ...FAILURE_MESSAGES[failure]);
            return;
        }
        context.showStatus('success', 'Conectando...', 'Un momento, se está estableciendo la conexión directa.');
    }

    async function joinNow() {
        if (blockedOffline()) return;
        const text = slot('offer-input').value;
        if (!text.trim()) {
            context.showStatus('error', 'Falta el código de conexión', 'Escanee el código QR del otro dispositivo o pegue su código.');
            return;
        }
        stopCamera();
        const result = await session.join(text, slot('key-input').value);
        if (result.failure) {
            context.showStatus('error', ...FAILURE_MESSAGES[result.failure]);
            return;
        }
        answerCode = result.answer;
        slot('answer-code').value = answerCode;
        renderQr(slot('answer-qr'), slot('answer-qr-note'), answerCode);
        slot('join-form').hidden = true;
        slot('join-answer').hidden = false;
        context.hideStatus();
    }

    async function sendData() {
        context.showStatus('success', 'Esperando confirmación...', 'El otro dispositivo debe revisar y confirmar los datos antes de reemplazarlos.');
        const outcome = await session.send(context.getFullData());
        context.showStatus(...OUTCOME_MESSAGES[outcome]);
    }

    async function copyText(text, title) {
        if (await clipboard.copyText(text)) {
            context.showStatus('success', title, 'Envíelo al otro dispositivo.');
            return;
        }
        context.showStatus('error', 'No se pudo copiar', 'Mantenga presionado el texto para copiarlo manualmente.');
    }

    function handleScanned(kind, text) {
        if (text === lastRejected) return;
        if (kind === 'offer') {
            const invite = directSync.parseInvite(text);
            if (invite.code === null) {
                lastRejected = text;
                context.showStatus('error', ...FAILURE_MESSAGES[Failure.CODE]);
                return;
            }
            slot('offer-input').value = text;
            stopCamera();
            pendingButton.run(root.querySelector('[data-direct="join-now"]'), joinNow);
            return;
        }
        if (directSync.findAnswer(text) === null) {
            lastRejected = text;
            context.showStatus('error', ...FAILURE_MESSAGES[Failure.CODE]);
            return;
        }
        slot('answer-input').value = text;
        stopCamera();
        pendingButton.run(root.querySelector('[data-direct="accept-answer"]'), acceptAnswer);
    }

    async function toggleScan(kind) {
        if (camera !== null && cameraKind === kind) {
            stopCamera();
            return;
        }
        stopCamera();
        context.hideStatus();
        lastRejected = '';
        const token = cameraToken;
        const box = root.querySelector(`[data-camera="${kind}"]`);
        box.hidden = false;
        const result = await qrScanner.startCamera(box.querySelector('video'), text => handleScanned(kind, text));
        if (token !== cameraToken) {
            if (result.ok) result.stop();
            return;
        }
        if (!result.ok) {
            box.hidden = true;
            context.showStatus('error', ...context.cameraMessage(result.reason));
            return;
        }
        camera = result;
        cameraKind = kind;
        root.querySelector(`[data-direct="scan-${kind}"] span`).textContent = SCAN_STOP_LABEL;
    }

    function disconnect() {
        resetAll();
        context.showStatus('success', 'Dispositivos desconectados', 'La conexión se cerró. Para volver a sincronizar cree una nueva.');
    }

    function bind() {
        const actions = {
            host: startHost,
            join: showJoin,
            cancel: resetAll,
            disconnect,
            send: sendData,
            apply: applyIncoming,
            reject: rejectIncoming,
            'accept-answer': acceptAnswer,
            'join-now': joinNow,
            'scan-answer': () => toggleScan('answer'),
            'scan-offer': () => toggleScan('offer'),
            'copy-host': () => copyText(hostCode, '¡Código copiado!'),
            'copy-key': () => copyText(hostKey, '¡Clave copiada!'),
            'copy-answer': () => copyText(answerCode, '¡Código de respuesta copiado!')
        };
        root.addEventListener('click', event => {
            const button = event.target.closest('[data-direct]');
            if (!button || !root.contains(button)) return;
            const action = actions[button.dataset.direct];
            if (action) pendingButton.run(button, async () => action());
        });
    }

    function mount(container, config) {
        root = container;
        context = config;
        session = directSync.createSession({ onPhase: handlePhase, onIncoming: handleIncoming });
        root.innerHTML = template();
        bind();
        showView('start');
        paintConnection();
        window.addEventListener('online', onConnectionChange);
        window.addEventListener('offline', onConnectionChange);
        return Object.freeze({ stopCamera, reset: resetAll });
    }

    ServiceProgram.directSyncPanel = Object.freeze({ mount, unsupportedMessage: UNSUPPORTED });
})();
// Created by: @xorodev (CipherCoreDev). 2026