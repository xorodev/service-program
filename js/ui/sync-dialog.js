(() => {
    'use strict';

    const { SYNC, FIELDS, LOGO, LOGO_BORDER } = ServiceProgram.programConfig;
    const { isOmitted, isValidValue } = ServiceProgram.textUtils;
    const { formatLongDate } = ServiceProgram.dateUtils;
    const { THEMES } = ServiceProgram.themeConfig;
    const { syncCodec, qrCode, qrScanner, clipboard, uiPrefs } = ServiceProgram;
    const { Status } = syncCodec;
    const { CameraFailure, ImageStatus } = qrScanner;

    const UPDATE_WAIT_MS = 3000;
    const TABS = Object.freeze({ SEND: 'send', RECEIVE: 'receive', DIRECT: 'direct' });
    const SENT_CODES_KEY = 'sentCodes';
    const DATA_FILE_TYPE = 'application/octet-stream';
    const BORDER_LABELS = Object.freeze({
        [LOGO_BORDER.MODES.THEME]: 'Del tema',
        [LOGO_BORDER.MODES.DOMINANT]: 'Color más usado del logotipo',
        [LOGO_BORDER.MODES.CUSTOM]: 'Personalizado'
    });
    const MEGABYTE = 1024 * 1024;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const SCAN_LABELS = Object.freeze({ idle: 'Escanear con la cámara', active: '¡Detener la cámara!' });

    const CODE_MESSAGES = Object.freeze({
        [Status.FOREIGN]: ['El código QR no es del Programa del Servicio', 'Solo se pueden leer los códigos QR creados desde la opción «Enviar» de esta página.'],
        [Status.DAMAGED]: ['El código QR está incompleto o dañado', 'Genere uno nuevo en el otro dispositivo e inténtelo de nuevo.'],
        [Status.NEWER]: ['El código QR es de una versión más reciente', 'Actualice la página o la aplicación en este dispositivo e inténtelo de nuevo.']
    });
    const CAMERA_MESSAGES = Object.freeze({
        [CameraFailure.UNSUPPORTED]: ['La cámara no está disponible', 'Este navegador no permite usar la cámara aquí. Puede subir una imagen del código QR o pegar el texto del código QR.'],
        [CameraFailure.DENIED]: ['Permiso de cámara denegado', 'Permita el acceso a la cámara en la configuración del navegador e inténtelo de nuevo, o suba una imagen del código QR.'],
        [CameraFailure.NOT_FOUND]: ['No se encontró ninguna cámara', 'Suba una imagen del código QR o pegue el texto del código QR.'],
        [CameraFailure.FAILED]: ['No fue posible iniciar la cámara', 'Cierre las aplicaciones que la estén usando e inténtelo de nuevo.']
    });
    const IMAGE_MESSAGES = Object.freeze({
        [ImageStatus.INVALID]: ['Archivo no válido', `Elija una imagen (formatos aceptados: PNG, JPG o una captura de pantalla) de menos de ${SYNC.MAX_IMAGE_BYTES / MEGABYTE}MB.`],
        [ImageStatus.EMPTY]: ['No se encontró ningún código QR', 'Asegúrese de que el código QR se vea completo, nítido y sin reflejos.']
    });

    const FILE_MESSAGES = Object.freeze({
        [Status.FOREIGN]: ['El archivo no es del Programa del Servicio', 'Solo se pueden leer los archivos creados desde la opción «Archivo con logotipo» de esta página.'],
        [Status.DAMAGED]: ['El archivo está incompleto o dañado', 'Genere uno nuevo en el otro dispositivo e inténtelo de nuevo.'],
        [Status.NEWER]: ['El archivo es de una versión más reciente', 'Actualice la página o la aplicación en este dispositivo e inténtelo de nuevo.'],
        [Status.LOCKED]: ['No fue posible abrir el archivo', 'Escanee primero el código QR más reciente de «Enviar» en el otro dispositivo y luego suba el archivo.']
    });
    const PENDING_MESSAGE = 'Revise los datos y toque «Aplicar en este dispositivo» para terminar.';
    const MEDIA_TITLE = '¡Se detectó contenido multimedia!';
    const MEDIA_MESSAGE = 'El código QR se leyó correctamente e incluye un logotipo y un borde personalizado en un archivo adicional. Para aplicarlos, presione «Subir imagen o archivo» y elija el archivo .spsync generado con el botón «Archivo con logotipo», no la imagen del código QR. Luego presione «Aplicar en este dispositivo».';
    const MEDIA_PENDING_ROW = ['Contenido multimedia:', 'Pendiente: suba el archivo con el logotipo'];
    const OWN_CODE_MESSAGE = ['El código QR se creó en este dispositivo', 'No es necesario sincronizar los mismos datos en el mismo dispositivo. Escanee o pegue el código QR en otro dispositivo, no en este.'];
    const OWN_FILE_MESSAGE = ['El archivo se creó en este dispositivo', 'No es necesario sincronizar el mismo logotipo y los mismos datos en el mismo dispositivo. Suba el archivo en otro dispositivo, no en este.'];

    const icon = paths => `<svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    const ICONS = Object.freeze({
        close: icon('<path d="M6 6l12 12"></path><path d="M18 6L6 18"></path>'),
        share: icon('<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"></path>'),
        download: icon('<path d="M12 4v12M7 11l5 5 5-5"></path><path d="M4 20h16"></path>'),
        copy: icon('<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path>'),
        camera: icon('<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"></path><circle cx="12" cy="13" r="3.5"></circle>'),
        image: icon('<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>'),
        torch: icon('<path d="M13 2 4 14h7l-1 8 9-12h-7z"></path>'),
        file: icon('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path>'),
        check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"></path>'),
        paste: icon('<rect x="6" y="4" width="12" height="17" rx="2"></rect><path d="M9 4.5h6M9 11h6M9 15h4"></path>')
    });

    let dialog = null;
    let elements = null;
    let options = null;
    let scanner = null;
    let scanToken = 0;
    let hintTimer = 0;
    let statusTimer = null;
    let currentText = '';
    let sessionKey = null;
    let scannedKey = null;
    let lastRejected = '';
    let pending = null;
    let busy = false;
    let directPanel = null;

    function template() {
        return `
        <form class="report-form" method="dialog" novalidate>
            <header class="report-header">
                <div>
                    <h2 id="sync-title">Sincronizar dispositivos</h2>
                    <p>Comparta su programa con otro dispositivo sin registrarse.</p>
                </div>
                <button type="button" class="report-close" data-sync-close aria-label="Cerrar" title="Cerrar">${ICONS.close}</button>
            </header>
            <div class="report-content">
                <div class="sync-tabs" role="tablist" aria-label="Modo de sincronización">
                    <button type="button" role="tab" id="sync-tab-send" data-sync-tab="send" aria-controls="sync-panel-send" aria-selected="true">Enviar</button>
                    <button type="button" role="tab" id="sync-tab-receive" data-sync-tab="receive" aria-controls="sync-panel-receive" aria-selected="false" tabindex="-1">Recibir</button>
                    <button type="button" role="tab" id="sync-tab-direct" data-sync-tab="direct" aria-controls="sync-panel-direct" aria-selected="false" tabindex="-1" title="Conexión directa entre dispositivos">Conexión directa</button>
                </div>
                <section id="sync-panel-send" role="tabpanel" aria-labelledby="sync-tab-send" class="sync-panel">
                    <p class="sync-lead">En el otro dispositivo abra la página, toque «Sincronizar con otro dispositivo», elija «Recibir» y escanee este código QR. Suba el brillo de esta pantalla al máximo para que se lea mejor.</p>
                    <div id="sync-qr-box" class="sync-qr-box"></div>
                    <p id="sync-qr-meta" class="sync-meta"></p>
                    <div class="sync-actions">
                        <button type="button" class="report-send report-send--whatsapp" data-sync-action="share">${ICONS.share}<span>Compartir</span></button>
                        <button type="button" class="report-send report-send--mail" data-sync-action="download">${ICONS.download}<span>Descargar imagen</span></button>
                        <button type="button" class="report-send report-send--copy" data-sync-action="copy">${ICONS.copy}<span>¡Copiar código QR!</span></button>
                        <button type="button" id="sync-send-file" class="report-send report-send--sms" title="Disponible cuando haya subido un logotipo personalizado">${ICONS.file}<span>Archivo con logotipo</span></button>
                    </div>
                </section>
                <section id="sync-panel-receive" role="tabpanel" aria-labelledby="sync-tab-receive" class="sync-panel" hidden>
                    <p class="sync-lead">Escanee el código QR que aparece en la opción «Enviar» del otro dispositivo. Si recibió un archivo, escanee primero ese código QR y luego suba el archivo.</p>
                    <div id="sync-camera" class="sync-camera" hidden>
                        <video id="sync-video" playsinline muted></video>
                        <span class="sync-camera-frame" aria-hidden="true"></span>
                    </div>
                    <div id="sync-camera-tools" class="sync-camera-tools" hidden>
                        <label id="sync-zoom-field" class="sync-zoom" hidden>
                            <span>Zoom</span>
                            <input type="range" id="sync-zoom" aria-label="Zoom de la cámara">
                            <output id="sync-zoom-value"></output>
                        </label>
                        <button type="button" id="sync-torch" class="sync-torch" aria-pressed="false" hidden>${ICONS.torch}<span>Linterna</span></button>
                    </div>
                    <p id="sync-scan-hint" class="sync-lead" hidden>¿No se lee? Suba el brillo de la pantalla del otro dispositivo, acerque o aleje el celular hasta ver el código QR nítido dentro del marco y utilice el zoom. También puede subir una captura del código QR o pegarlo en «Pegar código QR».</p>
                    <div class="sync-actions">
                        <button type="button" id="sync-scan" class="report-send report-send--mail">${ICONS.camera}<span>${SCAN_LABELS.idle}</span></button>
                        <button type="button" id="sync-upload" class="report-send report-send--sms">${ICONS.image}<span>Subir imagen o archivo</span></button>
                    </div>
                    <input type="file" id="sync-file" accept="image/*,${SYNC.DATA_FILE_EXTENSION}" hidden>
                    <label class="report-field">
                        <span class="report-label">Pegar código QR <em>(opcional)</em></span>
                        <textarea id="sync-paste" rows="3" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Pegue aquí el código QR que copió en el otro dispositivo..."></textarea>
                    </label>
                    <button type="button" id="sync-read" class="report-send report-send--copy">${ICONS.paste}<span>¡Comprobar código QR!</span></button>
                    <div id="sync-found" class="sync-found" hidden>
                        <p class="sync-found-title">Datos recibidos</p>
                        <dl id="sync-summary" class="sync-summary"></dl>
                        <p class="sync-warning">¡Al aplicarlos se reemplazarán los valores actuales de este dispositivo!</p>
                        <div class="sync-actions">
                            <button type="button" id="sync-apply" class="report-send report-send--mail">${ICONS.check}<span>¡Aplicar en este dispositivo!</span></button>
                            <button type="button" id="sync-discard" class="report-send report-send--copy">Cancelar</button>
                        </div>
                    </div>
                </section>
                <section id="sync-panel-direct" role="tabpanel" aria-labelledby="sync-tab-direct" class="sync-panel" hidden></section>
                <p id="sync-notice" class="sync-notice" role="note"><strong>El código QR no incluye el logotipo personalizado ni el color de borde tomado de él.</strong> Para transferirlos, utilice «Archivo con logotipo»; el archivo va cifrado y solo se abre con el código QR. Todo lo demás sí se transfiere: Título, Fecha, Tema, Orden, Nombres y Ajustes del Círculo.</p>
                <div id="sync-status" class="report-status" role="status" aria-live="polite" hidden></div>
            </div>
        </form>`;
    }

    function hideStatus() {
        clearTimeout(statusTimer);
        elements.status.hidden = true;
    }

    function showStatus(tone, title, message) {
        const { status } = elements;
        status.hidden = false;
        status.dataset.tone = tone;
        status.replaceChildren();
        const heading = document.createElement('strong');
        heading.textContent = title;
        const text = document.createElement('span');
        text.textContent = message;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'report-status-close';
        close.setAttribute('aria-label', 'Cerrar notificación');
        close.title = 'Cerrar notificación';
        close.innerHTML = ICONS.close;
        close.addEventListener('click', hideStatus);
        status.append(heading, text, close);
        clearTimeout(statusTimer);
        statusTimer = setTimeout(hideStatus, Math.min(SYNC.STATUS_MAX_MS, SYNC.STATUS_MIN_MS + message.length * SYNC.STATUS_MS_PER_CHARACTER));
        status.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }

    function showMessage(tone, [title, message]) {
        showStatus(tone, title, message);
    }

    function namedCount(values) {
        return FIELDS.filter(field => !isOmitted(values[field.id]) && isValidValue(values[field.id])).length;
    }

    function renderSummary(data, awaitingFile, target = elements.summary) {
        const rows = [
            ['Título:', data.title],
            ['Fecha:', formatLongDate(data.date)],
            ['Tema seleccionado:', THEMES[data.theme].name],
            ['Apartados con nombre:', `${namedCount(data.values)} de ${FIELDS.length}`]
        ];
        if (Object.hasOwn(data, 'logo')) {
            rows.push(['Logotipo:', data.logo ? 'Personalizado' : 'Del tema'], ['Borde del logotipo:', BORDER_LABELS[data.borderMode]]);
        } else if (awaitingFile) {
            rows.push(MEDIA_PENDING_ROW);
        }
        target.replaceChildren(...rows.flatMap(([label, value]) => {
            const term = document.createElement('dt');
            term.textContent = label;
            const detail = document.createElement('dd');
            detail.textContent = value;
            return [term, detail];
        }));
    }

    function savedSentCodes() {
        const saved = uiPrefs.read()[SENT_CODES_KEY];
        return Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : [];
    }

    function wasSentHere(key) {
        return savedSentCodes().includes(key);
    }

    function rememberSent(key) {
        const known = savedSentCodes().filter(item => item !== key);
        uiPrefs.set(SENT_CODES_KEY, [...known, key].slice(-SYNC.REMEMBERED_CODES));
    }

    function renderCode() {
        const data = options.getData();
        const hasLogo = options.getFullData().logo !== null;
        currentText = syncCodec.encode(data, hasLogo ? sessionKey : null);
        const canvas = qrCode.render(currentText, SYNC.DISPLAY_PX);
        elements.sendFile.disabled = canvas === null || !hasLogo;
        elements.sendButtons.forEach(button => {
            button.disabled = canvas === null;
        });
        if (canvas === null) {
            elements.qrBox.replaceChildren();
            elements.meta.textContent = '';
            showStatus('error', 'No fue posible crear el código QR', 'Hay demasiada información para un solo código QR. Reduzca los textos e inténtelo de nuevo.');
            return;
        }
        rememberSent(syncCodec.fingerprint(currentText));
        canvas.className = 'sync-qr';
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', 'Código QR para sincronizar el programa');
        elements.qrBox.replaceChildren(canvas);
        elements.meta.textContent = `${namedCount(data.values)} de ${FIELDS.length} apartados con nombre · Tema seleccionado: ${THEMES[data.theme].name}`;
    }

    function saveBlob(blob, fileName = SYNC.FILE_NAME) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function readFooterLines() {
        return [...document.querySelectorAll('.site-credits > span:not([hidden])')].map(line => ({
            label: line.firstChild.textContent,
            value: line.querySelector('strong').textContent
        }));
    }

    function readTheme() {
        const card = document.getElementById('program-card');
        const title = document.getElementById('theme-title');
        const wrap = document.getElementById('theme-icon-wrap');
        const image = document.getElementById('theme-logo');
        const label = card?.querySelector('.theme-label');
        const value = card?.querySelector('.theme-val');
        if (!card || !title || !wrap || !label || !value) return null;
        const cardStyle = getComputedStyle(card);
        const titleStyle = getComputedStyle(title);
        const wrapStyle = getComputedStyle(wrap);
        const custom = wrap.dataset.logo === 'custom' && image.complete && image.naturalWidth > 0;
        return {
            background: cardStyle.backgroundColor,
            border: cardStyle.borderTopColor,
            title: title.textContent.toUpperCase(),
            titleColor: titleStyle.color,
            titleFamily: titleStyle.fontFamily,
            labelColor: getComputedStyle(label).color,
            valueColor: getComputedStyle(value).color,
            logo: {
                image: custom ? image : null,
                background: wrapStyle.backgroundColor,
                border: wrapStyle.borderTopColor,
                color: wrapStyle.color
            }
        };
    }

    async function createImageBlob() {
        await Promise.race([ServiceProgram.lastUpdate?.settled() ?? null, new Promise(resolve => setTimeout(resolve, UPDATE_WAIT_MS))]);
        const canvas = qrCode.render(currentText, SYNC.DOWNLOAD_PX);
        return canvas === null ? null : qrCode.toBlob(await qrCode.withTheme(canvas, readFooterLines(), readTheme()));
    }

    function reportSaved(prefix) {
        showStatus('success', '¡Imagen del código QR guardada!', `${prefix}Ábrala en el otro dispositivo desde «Recibir» y «Subir imagen del código QR».`);
    }

    function reportImageFailure() {
        showStatus('error', 'No fue posible crear la imagen', 'Inténtelo de nuevo o utilice la opción «¡Copiar código QR!».');
    }

    async function downloadCode() {
        const blob = await createImageBlob();
        if (blob === null) {
            reportImageFailure();
            return;
        }
        saveBlob(blob);
        reportSaved('');
    }

    async function shareCode() {
        const blob = await createImageBlob();
        if (blob === null) {
            reportImageFailure();
            return;
        }
        const file = new File([blob], SYNC.FILE_NAME, { type: 'image/png' });
        if (!navigator.canShare?.({ files: [file] })) {
            saveBlob(blob);
            reportSaved('Su dispositivo no permite compartir directamente. ');
            return;
        }
        try {
            await navigator.share({ files: [file], title: 'Programa del Servicio', text: SYNC.SHARE_TEXT });
            showStatus('success', '¡Código QR compartido!', 'En el otro dispositivo abra la imagen desde «Recibir» y «Subir imagen del código QR».');
        } catch (error) {
            if (error.name === 'AbortError') return;
            saveBlob(blob);
            reportSaved('No fue posible compartir directamente. ');
        }
    }

    function reportFileSaved(prefix) {
        showStatus('success', '¡Archivo guardado!', `${prefix}En el otro dispositivo elija «Recibir», escanee primero este código QR y luego suba el archivo.`);
    }

    async function shareDataFile() {
        const text = await syncCodec.encryptFile(options.getFullData(), sessionKey);
        rememberSent(syncCodec.fileFingerprint(text));
        const blob = new Blob([text], { type: DATA_FILE_TYPE });
        const file = new File([blob], SYNC.DATA_FILE_NAME, { type: DATA_FILE_TYPE });
        if (!navigator.canShare?.({ files: [file] })) {
            saveBlob(blob, SYNC.DATA_FILE_NAME);
            reportFileSaved('Su dispositivo no permite compartir directamente. ');
            return;
        }
        try {
            await navigator.share({ files: [file], title: 'Programa del Servicio', text: SYNC.DATA_SHARE_TEXT });
            showStatus('success', '¡Archivo compartido!', 'En el otro dispositivo elija «Recibir», escanee primero este código QR y luego suba el archivo.');
        } catch (error) {
            if (error.name === 'AbortError') return;
            saveBlob(blob, SYNC.DATA_FILE_NAME);
            reportFileSaved('No fue posible compartir directamente. ');
        }
    }

    async function copyCode() {
        const copied = await clipboard.copyText(currentText);
        if (copied) {
            showStatus('success', '¡Código QR copiado!', 'Envíelo al otro dispositivo (por ejemplo, por WhatsApp). Allí elija «Recibir» y péguelo en el cuadro «Pegar código QR».');
            return;
        }
        showStatus('error', 'No se pudo copiar el código QR', 'Utilice las opciones «Compartir» o «Descargar imagen» para enviar la imagen del código QR.');
    }

    async function runSendAction(action) {
        if (busy) return;
        busy = true;
        try {
            await action();
        } finally {
            busy = false;
        }
    }

    function discardPending() {
        pending = null;
        elements.found.hidden = true;
    }

    function showPending(data, readTitle, message, awaitingFile = false) {
        pending = data;
        renderSummary(data, awaitingFile);
        elements.found.hidden = false;
        showStatus('success', readTitle, message);
        elements.found.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }

    function evaluate(text) {
        const decoded = syncCodec.decode(text);
        const clean = decoded.status === Status.OK ? options.sanitize(decoded.data) : null;
        if (clean === null) {
            showMessage('error', CODE_MESSAGES[decoded.status === Status.OK ? Status.DAMAGED : decoded.status]);
            return false;
        }
        if (wasSentHere(syncCodec.fingerprint(text))) {
            showMessage('error', OWN_CODE_MESSAGE);
            return false;
        }
        scannedKey = decoded.key;
        if (decoded.key === null) {
            showPending(clean, '¡Código QR leído correctamente!', PENDING_MESSAGE);
        } else {
            showPending(clean, MEDIA_TITLE, MEDIA_MESSAGE, true);
        }
        return true;
    }

    function isLogoUsable(dataUrl) {
        if (dataUrl === null) return Promise.resolve(true);
        return new Promise(resolve => {
            const image = new Image();
            image.onload = () => resolve(image.naturalWidth > 0 && image.naturalHeight > 0 && Math.max(image.naturalWidth, image.naturalHeight) <= LOGO.OUTPUT_SIZE);
            image.onerror = () => resolve(false);
            image.src = dataUrl;
        });
    }

    async function validateIncoming(candidate) {
        const clean = options.sanitize(candidate);
        if (clean === null || !(await isLogoUsable(clean.logo ?? null))) return null;
        return clean;
    }

    function applyDirect(clean) {
        return options.onApply(clean);
    }

    async function readDataFile(file) {
        if (file.size > SYNC.MAX_DATA_FILE_BYTES) {
            showMessage('error', FILE_MESSAGES[Status.DAMAGED]);
            return;
        }
        const text = await file.text();
        if (wasSentHere(syncCodec.fileFingerprint(text))) {
            showMessage('error', OWN_FILE_MESSAGE);
            return;
        }
        const decoded = await syncCodec.decryptFile(text, scannedKey);
        const clean = decoded.status === Status.OK ? options.sanitize(decoded.data) : null;
        if (clean === null || !(await isLogoUsable(clean.logo))) {
            showMessage('error', FILE_MESSAGES[decoded.status === Status.OK ? Status.DAMAGED : decoded.status]);
            return;
        }
        showPending(clean, '¡Archivo leído correctamente!', PENDING_MESSAGE);
    }

    function updateScanButton() {
        elements.scan.querySelector('span').textContent = scanner ? SCAN_LABELS.active : SCAN_LABELS.idle;
    }

    function stopScan() {
        scanToken += 1;
        clearTimeout(hintTimer);
        if (scanner) scanner.stop();
        scanner = null;
        elements.camera.hidden = true;
        elements.tools.hidden = true;
        elements.hint.hidden = true;
        updateScanButton();
    }

    function formatZoom(value) {
        return `${Number(value).toFixed(1)}×`;
    }

    function showCameraTools(camera) {
        elements.zoomField.hidden = camera.zoom === null;
        elements.torch.hidden = !camera.torch;
        elements.torch.setAttribute('aria-pressed', 'false');
        if (camera.zoom !== null) {
            Object.assign(elements.zoom, { min: camera.zoom.min, max: camera.zoom.max, step: camera.zoom.step, value: camera.zoom.value });
            elements.zoomValue.textContent = formatZoom(camera.zoom.value);
        }
        elements.tools.hidden = camera.zoom === null && !camera.torch;
    }

    function changeZoom() {
        elements.zoomValue.textContent = formatZoom(elements.zoom.value);
        scanner.setZoom(Number(elements.zoom.value));
    }

    function toggleTorch() {
        const enabled = elements.torch.getAttribute('aria-pressed') !== 'true';
        elements.torch.setAttribute('aria-pressed', String(enabled));
        scanner.setTorch(enabled);
    }

    function handleScanned(text) {
        if (text === lastRejected) return;
        if (evaluate(text)) {
            stopScan();
            return;
        }
        lastRejected = text;
    }

    async function toggleScan() {
        if (scanner) {
            stopScan();
            return;
        }
        discardPending();
        hideStatus();
        lastRejected = '';
        scanToken += 1;
        const token = scanToken;
        elements.scan.disabled = true;
        elements.camera.hidden = false;
        const result = await qrScanner.startCamera(elements.video, handleScanned);
        elements.scan.disabled = false;
        if (token !== scanToken) {
            if (result.ok) result.stop();
            return;
        }
        if (!result.ok) {
            elements.camera.hidden = true;
            showMessage('error', CAMERA_MESSAGES[result.reason]);
            return;
        }
        scanner = result;
        showCameraTools(result);
        hintTimer = setTimeout(() => {
            elements.hint.hidden = false;
        }, SYNC.SCAN_HINT_MS);
        updateScanButton();
    }

    async function readFile(file) {
        if (!file) return;
        stopScan();
        discardPending();
        hideStatus();
        if (!file.type.startsWith('image/')) {
            await readDataFile(file);
            elements.file.value = '';
            return;
        }
        const result = await qrScanner.readImage(file);
        elements.file.value = '';
        if (result.status === ImageStatus.OK) {
            evaluate(result.text);
            return;
        }
        showMessage('error', IMAGE_MESSAGES[result.status]);
    }

    function readPasted() {
        stopScan();
        discardPending();
        hideStatus();
        if (!elements.paste.value.trim()) {
            showStatus('error', 'Falta el código QR', 'Pegue primero el código que copió en el otro dispositivo.');
            elements.paste.focus();
            return;
        }
        if (evaluate(elements.paste.value)) elements.paste.value = '';
    }

    function applyPending() {
        if (pending === null) return;
        if (options.onApply(pending)) dialog.close();
    }

    function setTab(name) {
        stopScan();
        if (name !== TABS.DIRECT) directPanel?.stopCamera();
        discardPending();
        hideStatus();
        elements.tabs.forEach(tab => {
            const selected = tab.dataset.syncTab === name;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
        elements.sendPanel.hidden = name !== TABS.SEND;
        elements.receivePanel.hidden = name !== TABS.RECEIVE;
        elements.directPanel.hidden = name !== TABS.DIRECT;
        elements.notice.hidden = name === TABS.DIRECT;
        if (name === TABS.SEND) renderCode();
    }

    function lockScroll(locked) {
        const root = document.documentElement;
        if (locked) root.style.setProperty('--scrollbar-width', `${window.innerWidth - root.clientWidth}px`);
        root.classList.toggle('sync-open', locked);
    }

    function open() {
        if (dialog.open) return;
        lockScroll(true);
        sessionKey = syncCodec.canEncrypt() ? syncCodec.generateKey() : null;
        dialog.showModal();
        setTab(TABS.SEND);
    }

    function handleClose() {
        stopScan();
        directPanel?.reset();
        discardPending();
        hideStatus();
        elements.paste.value = '';
        elements.file.value = '';
        sessionKey = null;
        scannedKey = null;
        lockScroll(false);
    }

    function handleTabKeys(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const visible = elements.tabs.filter(tab => !tab.hidden);
        const names = visible.map(tab => tab.dataset.syncTab);
        const current = names.indexOf(event.target.dataset.syncTab);
        if (current < 0) return;
        event.preventDefault();
        const next = (current + (event.key === 'ArrowRight' ? 1 : -1) + names.length) % names.length;
        setTab(names[next]);
        visible[next].focus();
    }

    function bind(openButton) {
        openButton.addEventListener('click', open);
        dialog.addEventListener('click', event => {
            if (event.target === dialog || event.target.closest('[data-sync-close]')) dialog.close();
        });
        dialog.addEventListener('close', handleClose);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stopScan();
        });
        elements.tabs.forEach(tab => tab.addEventListener('click', () => setTab(tab.dataset.syncTab)));
        dialog.querySelector('.sync-tabs').addEventListener('keydown', handleTabKeys);
        const sendActions = { share: shareCode, download: downloadCode, copy: copyCode };
        elements.sendButtons.forEach(button => {
            button.addEventListener('click', () => ServiceProgram.pending.run(button, () => runSendAction(sendActions[button.dataset.syncAction])));
        });
        elements.sendFile.addEventListener('click', () => ServiceProgram.pending.run(elements.sendFile, () => runSendAction(shareDataFile)));
        elements.scan.addEventListener('click', () => ServiceProgram.pending.run(elements.scan, toggleScan));
        elements.zoom.addEventListener('input', changeZoom);
        elements.torch.addEventListener('click', toggleTorch);
        elements.upload.addEventListener('click', () => elements.file.click());
        elements.file.addEventListener('change', () => ServiceProgram.pending.run(elements.upload, () => readFile(elements.file.files[0])));
        elements.read.addEventListener('click', readPasted);
        elements.apply.addEventListener('click', applyPending);
        elements.discard.addEventListener('click', () => {
            discardPending();
            hideStatus();
        });
    }

    function mountDirectPanel() {
        const panel = ServiceProgram.directSyncPanel;
        const supported = Boolean(panel) && Boolean(ServiceProgram.directSync?.isSupported());
        elements.tabs.find(tab => tab.dataset.syncTab === TABS.DIRECT).hidden = !supported;
        if (!supported) return;
        directPanel = panel.mount(elements.directPanel, {
            showStatus,
            hideStatus,
            renderSummary: (target, data) => renderSummary(data, false, target),
            validate: validateIncoming,
            apply: applyDirect,
            getFullData: () => options.getFullData(),
            cameraMessage: reason => CAMERA_MESSAGES[reason],
            activate: () => setTab(TABS.DIRECT)
        });
    }

    function init(config) {
        const openButton = document.getElementById('btn-sync');
        if (typeof HTMLDialogElement === 'undefined' || !qrCode.isAvailable()) {
            openButton.hidden = true;
            return;
        }
        options = config;
        dialog = document.createElement('dialog');
        dialog.id = 'sync-dialog';
        dialog.className = 'report-dialog sync-dialog';
        dialog.setAttribute('aria-labelledby', 'sync-title');
        dialog.dataset.noSwipe = '';
        dialog.innerHTML = template();
        document.body.append(dialog);
        elements = {
            tabs: [...dialog.querySelectorAll('[data-sync-tab]')],
            sendPanel: dialog.querySelector('#sync-panel-send'),
            receivePanel: dialog.querySelector('#sync-panel-receive'),
            directPanel: dialog.querySelector('#sync-panel-direct'),
            notice: dialog.querySelector('#sync-notice'),
            qrBox: dialog.querySelector('#sync-qr-box'),
            meta: dialog.querySelector('#sync-qr-meta'),
            sendButtons: [...dialog.querySelectorAll('[data-sync-action]')],
            sendFile: dialog.querySelector('#sync-send-file'),
            camera: dialog.querySelector('#sync-camera'),
            video: dialog.querySelector('#sync-video'),
            tools: dialog.querySelector('#sync-camera-tools'),
            zoomField: dialog.querySelector('#sync-zoom-field'),
            zoom: dialog.querySelector('#sync-zoom'),
            zoomValue: dialog.querySelector('#sync-zoom-value'),
            torch: dialog.querySelector('#sync-torch'),
            hint: dialog.querySelector('#sync-scan-hint'),
            scan: dialog.querySelector('#sync-scan'),
            upload: dialog.querySelector('#sync-upload'),
            file: dialog.querySelector('#sync-file'),
            paste: dialog.querySelector('#sync-paste'),
            read: dialog.querySelector('#sync-read'),
            found: dialog.querySelector('#sync-found'),
            summary: dialog.querySelector('#sync-summary'),
            apply: dialog.querySelector('#sync-apply'),
            discard: dialog.querySelector('#sync-discard'),
            status: dialog.querySelector('#sync-status')
        };
        elements.sendFile.hidden = !syncCodec.canEncrypt();
        mountDirectPanel();
        bind(openButton);
    }

    ServiceProgram.syncDialog = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026