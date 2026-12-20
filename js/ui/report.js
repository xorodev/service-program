(() => {
    'use strict';

    const { FIELDS, DEFAULT_ORDER } = ServiceProgram.programConfig;
    const { isValidValue, isOmitted } = ServiceProgram.textUtils;
    const { WEEKDAYS } = ServiceProgram.dateUtils;
    const { THEMES } = ServiceProgram.themeConfig;
    const { clipboard, errorLog } = ServiceProgram;

    const SUPPORT = Object.freeze({
        email: 'corex.dev@proton.me',
        phoneDisplay: '+504 9776-4448',
        phoneDigits: '50497764448',
        phoneSms: '+50497764448'
    });
    const REPORT_TYPES = Object.freeze([
        'Error o falla',
        'Algo no funciona como esperaba',
        'Problema de diseño o de texto',
        'Sugerencia o idea',
        'Otro'
    ]);
    const MIN_DESCRIPTION = 10;
    const MAX_DESCRIPTION = 700;
    const MAX_OPTIONAL = 400;
    const MAX_NAME = 40;
    const MAILTO_LIMIT = 3500;
    const SHORT_LINK_LIMIT = 1800;
    const HIGH_ENTROPY_WAIT_MS = 800;
    const MIN_STATUS_MS = 4000;
    const MAX_STATUS_MS = 10000;
    const READING_MS_PER_CHARACTER = 60;
    const WIDE_LAYOUT_QUERY = '(min-width: 1000px)';
    const FONT_PROBES = Object.freeze(['700 16px Cinzel', '600 14px Montserrat']);

    let dialog = null;
    let elements = null;
    let options = null;
    let highEntropy = {};

    function yesNo(value) {
        return value ? 'Sí' : 'No';
    }

    function media(query) {
        return window.matchMedia(query).matches;
    }

    function storageWorks() {
        try {
            const key = 'service-program:probe';
            window.localStorage.setItem(key, '1');
            window.localStorage.removeItem(key);
            return true;
        } catch (error) {
            return false;
        }
    }

    function fontsLoaded() {
        try {
            return FONT_PROBES.every(face => document.fonts.check(face));
        } catch (error) {
            return false;
        }
    }

    async function readHighEntropy() {
        const data = navigator.userAgentData;
        if (!data || !data.getHighEntropyValues) return {};
        const timeout = new Promise(resolve => window.setTimeout(() => resolve({}), HIGH_ENTROPY_WAIT_MS));
        try {
            return await Promise.race([
                data.getHighEntropyValues(['model', 'platformVersion', 'architecture', 'fullVersionList']),
                timeout
            ]);
        } catch (error) {
            return {};
        }
    }

    function browserName() {
        const list = highEntropy.fullVersionList || (navigator.userAgentData && navigator.userAgentData.brands) || [];
        const meaningful = list.filter(({ brand }) => !/not.?a.?brand/i.test(brand));
        return meaningful.length ? meaningful.map(({ brand, version }) => `${brand} ${version}`).join(', ') : 'No disponible';
    }

    function programSummary() {
        const snapshot = options.getSnapshot();
        const values = FIELDS.map(field => snapshot.values[field.id]);
        const omitted = values.filter(isOmitted).length;
        const filled = values.filter(value => !isOmitted(value) && isValidValue(value)).length;
        const orderChanged = snapshot.order.some((id, index) => id !== DEFAULT_ORDER[index]);
        const theme = THEMES[snapshot.theme];
        return [
            ['Vista activa', document.getElementById('app').dataset.view === 'preview' ? 'Vista previa' : 'Editar valores', true],
            ['Distribución', media(WIDE_LAYOUT_QUERY) ? 'Editor y vista previa lado a lado' : 'Pestañas (pantalla pequeña)', true],
            ['Tema o modo', theme && theme.name ? `${theme.name} (${snapshot.theme})` : snapshot.theme, true],
            ['Día del servicio', WEEKDAYS[options.getWeekday()], false],
            ['Fecha del programa', snapshot.date, false],
            ['Orden de apartados', orderChanged ? 'Modificado' : 'Original', false],
            ['Apartados con nombre', `${filled} de ${FIELDS.length}`, false],
            ['Apartados omitidos', String(omitted), false],
            ['Apartados vacíos', String(FIELDS.length - filled - omitted), false]
        ];
    }

    function deviceSummary() {
        const nav = navigator;
        const data = nav.userAgentData;
        const platform = (data && data.platform) || nav.platform || 'No disponible';
        const system = highEntropy.platformVersion ? `${platform} ${highEntropy.platformVersion}` : platform;
        const lines = [
            ['Sistema', system, true],
            ['Navegador', browserName(), true]
        ];
        if (highEntropy.model) lines.push(['Modelo', highEntropy.model, true]);
        if (highEntropy.architecture) lines.push(['Arquitectura', highEntropy.architecture, false]);
        lines.push(
            ['Agente de usuario', nav.userAgent, true],
            ['Procesadores', nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : 'No disponible', false],
            ['Memoria aproximada', nav.deviceMemory ? `${nav.deviceMemory}GB` : 'No disponible', false],
            ['Pantalla táctil', `${yesNo(nav.maxTouchPoints > 0)} (${nav.maxTouchPoints} ${nav.maxTouchPoints === 1 ? 'punto' : 'puntos'})`, false],
            ['Puntero principal', media('(pointer: coarse)') ? 'Táctil (dedo)' : 'Preciso (ratón)', false]
        );
        return lines;
    }

    function screenSummary() {
        const viewport = window.visualViewport;
        const orientation = screen.orientation && screen.orientation.type;
        return [
            ['Resolución de pantalla', `${screen.width}×${screen.height}px`, true],
            ['Ventana del navegador', `${window.innerWidth}×${window.innerHeight}px`, true],
            ['Densidad de píxeles', String(window.devicePixelRatio), false],
            ['Orientación', orientation || (window.innerHeight >= window.innerWidth ? 'vertical' : 'horizontal'), false],
            ['Zoom de pantalla', viewport ? viewport.scale.toFixed(2) : 'No disponible', false]
        ];
    }

    function environmentSummary() {
        const nav = navigator;
        const connection = nav.connection || {};
        const now = new Date();
        const offsetMinutes = -now.getTimezoneOffset();
        const sign = offsetMinutes >= 0 ? '+' : '-';
        const hours = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0');
        const minutes = String(Math.abs(offsetMinutes) % 60).padStart(2, '0');
        let timeZone = 'No disponible';
        try {
            timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        } catch (error) {
            timeZone = 'No disponible';
        }
        return [
            ['Idioma', (nav.languages && nav.languages.length ? nav.languages.join(', ') : nav.language) || 'No disponible', false],
            ['Zona horaria', `${timeZone} (UTC${sign}${hours}:${minutes})`, false],
            ['Hora del dispositivo', now.toLocaleString('es'), true],
            ['Conexión a internet', nav.onLine ? 'En línea' : 'Sin conexión', true],
            ['Tipo de red', connection.effectiveType ? `${connection.effectiveType}${connection.saveData ? ' (ahorro de datos)' : ''}` : 'No disponible', false],
            ['Tema del dispositivo', media('(prefers-color-scheme: dark)') ? 'Oscuro' : 'Claro', false],
            ['Reducir movimiento', yesNo(media('(prefers-reduced-motion: reduce)')), false],
            ['Instalada como app', yesNo(media('(display-mode: standalone)')), false]
        ];
    }

    function capabilitySummary() {
        return [
            ['Almacenamiento local', storageWorks() ? 'Funciona' : 'No disponible', true],
            ['Compartir nativo', yesNo(typeof navigator.share === 'function'), false],
            ['Portapapeles moderno', yesNo(Boolean(navigator.clipboard) && window.isSecureContext), false],
            ['Exportar imagen (canvas)', yesNo(typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.toBlob === 'function'), true],
            ['Tipografías cargadas', yesNo(fontsLoaded()), true],
            ['Conexión segura (HTTPS)', yesNo(window.isSecureContext), false],
            ['Versión de la página', document.lastModified || 'No disponible', false],
            ['Dirección', `${window.location.origin === 'null' ? 'Archivo local' : window.location.origin}${window.location.pathname}`, false],
            ['Tiempo desde que abrió la página', `${Math.round(performance.now() / 1000)}s`, false]
        ];
    }

    function errorSummary() {
        const recent = errorLog ? errorLog.recent() : [];
        if (!recent.length) return [['Errores de la página', 'Ninguno registrado', true]];
        return recent.map(({ time, message }, index) => [
            `Error ${index + 1} (${time.toLocaleTimeString('es')})`,
            message,
            true
        ]);
    }

    function collectSections() {
        return [
            { title: 'PROGRAMA:', lines: programSummary() },
            { title: 'DISPOSITIVO:', lines: deviceSummary() },
            { title: 'PANTALLA:', lines: screenSummary() },
            { title: 'ENTORNO:', lines: environmentSummary() },
            { title: 'CAPACIDADES:', lines: capabilitySummary() },
            { title: 'ERRORES RECIENTES:', lines: errorSummary() }
        ];
    }

    function formatSections(sections, compact) {
        return sections
            .map(({ title, lines }) => {
                const chosen = compact ? lines.filter(([, , essential]) => essential) : lines;
                if (!chosen.length) return '';
                return [`${title}`, ...chosen.map(([label, value]) => `- ${label}: ${value}`)].join('\n');
            })
            .filter(Boolean)
            .join('\n\n');
    }

    function readForm() {
        return {
            type: elements.type.value,
            description: elements.description.value.trim(),
            expected: elements.expected.value.trim(),
            steps: elements.steps.value.trim(),
            name: elements.name.value.trim(),
            includeTech: elements.includeTech.checked
        };
    }

    function buildMessage(compact) {
        const form = readForm();
        const parts = [
            'REPORTE | PROGRAMA DEL SERVICIO',
            `Tipo de reporte: ${form.type}`
        ];
        if (form.name) parts.push(`Enviado por la persona: ${form.name}`);
        parts.push('', '--- DESCRIPCIÓN DEL REPORTE ---', form.description);
        if (form.expected) parts.push('', '--- RESULTADO ESPERADO ---', form.expected);
        if (form.steps) parts.push('', '--- PASOS PARA REPETIR LA FALLA ---', form.steps);
        if (form.includeTech) parts.push('', '--- DETALLES TÉCNICOS ---', formatSections(collectSections(), compact));
        return parts.join('\n');
    }

    function buildSubject() {
        return `Reporte (${readForm().type}) | Programa del Servicio`;
    }

    function setTone(element, tone) {
        element.dataset.tone = tone;
    }

    let statusTimer = null;

    function hideStatus() {
        clearTimeout(statusTimer);
        elements.status.hidden = true;
    }

    function showStatus(tone, title, message) {
        const { status } = elements;
        status.hidden = false;
        setTone(status, tone);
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
        close.innerHTML = '<svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
        close.addEventListener('click', hideStatus);
        status.append(heading, text, close);
        clearTimeout(statusTimer);
        statusTimer = setTimeout(hideStatus, Math.min(MAX_STATUS_MS, MIN_STATUS_MS + message.length * READING_MS_PER_CHARACTER));
        status.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function updateCount() {
        elements.count.textContent = `${elements.description.value.length}/${MAX_DESCRIPTION}`;
        if (elements.description.getAttribute('aria-invalid') === 'true' && elements.description.value.trim().length >= MIN_DESCRIPTION) {
            clearDescriptionError();
        }
    }

    function clearDescriptionError() {
        elements.description.removeAttribute('aria-invalid');
        elements.help.textContent = `Mínimo ${MIN_DESCRIPTION} caracteres. Sea lo más específico posible.`;
        setTone(elements.help, 'normal');
    }

    function validate() {
        if (elements.description.value.trim().length >= MIN_DESCRIPTION) return true;
        elements.description.setAttribute('aria-invalid', 'true');
        elements.help.textContent = `Falta información: Escriba al menos ${MIN_DESCRIPTION} caracteres para poder entender qué pasó.`;
        setTone(elements.help, 'error');
        showStatus('error', 'Falta un paso', 'Cuéntenos qué pasó en el cuadro “¿Qué pasó?” y vuelva a presionar el botón de envío.');
        elements.description.focus();
        return false;
    }

    function refreshPreview() {
        const include = elements.includeTech.checked;
        elements.details.hidden = !include;
        if (!include) return;
        elements.preview.textContent = formatSections(collectSections(), false);
    }

    function openLink(url, newTab) {
        const link = document.createElement('a');
        link.href = url;
        if (newTab) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        document.body.append(link);
        link.click();
        link.remove();
    }

    function sendByEmail() {
        if (!validate()) return;
        const subject = encodeURIComponent(buildSubject());
        const base = `mailto:${SUPPORT.email}?subject=${subject}&body=`;
        let body = buildMessage(false);
        let shortened = false;
        if (base.length + encodeURIComponent(body).length > MAILTO_LIMIT) {
            body = buildMessage(true);
            shortened = true;
        }
        while (base.length + encodeURIComponent(body).length > MAILTO_LIMIT && body.length > 200) {
            body = body.slice(0, Math.floor(body.length * 0.9));
            shortened = true;
        }
        openLink(base + encodeURIComponent(body));
        showStatus(
            'success',
            'Abrimos su aplicación de correo',
            `El mensaje ya está redactado para ${SUPPORT.email}. Revíselo y presione “Enviar” desde su correo. ${shortened ? 'Como el reporte era largo, enviamos una versión resumida; si desea la completa, use “Copiar reporte”. ' : ''}¿No se abrió nada? Pulse “Copiar reporte”, péguelo en un correo nuevo y envíelo a esa dirección.`
        );
    }

    function shortMessage() {
        let message = buildMessage(true);
        if (encodeURIComponent(message).length > SHORT_LINK_LIMIT) message = message.slice(0, Math.floor(SHORT_LINK_LIMIT / 1.6));
        return message;
    }

    function sendByWhatsApp() {
        if (!validate()) return;
        openLink(`https://wa.me/${SUPPORT.phoneDigits}?text=${encodeURIComponent(shortMessage())}`, true);
        showStatus(
            'success',
            'Abrimos WhatsApp',
            `El reporte ya está escrito para el ${SUPPORT.phoneDisplay}. Presione el botón de enviar dentro de WhatsApp para completar el envío. ¿No se abrió? Pulse “Copiar reporte” y péguelo en un chat con ese número.`
        );
    }

    function sendBySms() {
        if (!validate()) return;
        openLink(`sms:${SUPPORT.phoneSms}?&body=${encodeURIComponent(shortMessage())}`);
        showStatus(
            'success',
            'Abrimos sus mensajes de texto',
            `El reporte ya está escrito para el ${SUPPORT.phoneDisplay}. Presione enviar en su aplicación de mensajes. Es posible que su operador cobre el SMS. ¿No se abrió? Pulse “Copiar reporte” y péguelo manualmente.`
        );
    }

    async function copyReport() {
        if (!validate()) return;
        const copied = await clipboard.copyText(buildMessage(false));
        if (copied) {
            showStatus(
                'success',
                '¡Reporte copiado!',
                `Ahora péguelo en un correo a ${SUPPORT.email} o en un mensaje al ${SUPPORT.phoneDisplay} (WhatsApp o SMS).`
            );
            return;
        }
        showStatus(
            'error',
            'No se pudo copiar automáticamente',
            'Abra “Ver exactamente qué detalles se enviarán”, copie el texto manualmente y péguelo junto a su descripción en un correo o mensaje (WhatsApp o SMS).'
        );
    }

    function template() {
        const typeOptions = REPORT_TYPES.map(type => `<option>${type}</option>`).join('');
        return `
        <form class="report-form" method="dialog" novalidate>
            <header class="report-header">
                <div>
                    <h2 id="report-title">Reportar un problema</h2>
                    <p>Cuéntenos qué ocurrió y envíelo en menos de un minuto.</p>
                </div>
                <button type="button" class="report-close" data-report-close aria-label="Cerrar" title="Cerrar">
                    <svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>
                </button>
            </header>
            <div class="report-content">
                <ol class="report-steps">
                    <li><span>1</span>¡Describa lo que pasó!</li>
                    <li><span>2</span>¡Elija cómo enviarlo!</li>
                    <li><span>3</span>¡Revise y envíe!</li>
                </ol>
                <label class="report-field">
                    <span class="report-label">Tipo de reporte:</span>
                    <select id="report-type">${typeOptions}</select>
                </label>
                <label class="report-field">
                    <span class="report-label">¿Qué pasó? <em>(obligatorio)</em></span>
                    <textarea id="report-description" rows="4" maxlength="${MAX_DESCRIPTION}" placeholder="Ejemplo: Al presionar “Descargar imagen” no se guarda nada y no aparece ningún aviso."></textarea>
                    <span class="report-meta"><span id="report-help" data-tone="normal">Mínimo ${MIN_DESCRIPTION} caracteres. Sea lo más específico posible.</span><span id="report-count">0/${MAX_DESCRIPTION}</span></span>
                </label>
                <label class="report-field">
                    <span class="report-label">¿Qué esperaba que pasara? <em>(opcional)</em></span>
                    <textarea id="report-expected" rows="2" maxlength="${MAX_OPTIONAL}" placeholder="Ejemplo: Que la imagen se descargara en mi teléfono."></textarea>
                </label>
                <label class="report-field">
                    <span class="report-label">Pasos para repetir la falla que tuvo <em>(opcional)</em></span>
                    <textarea id="report-steps" rows="3" maxlength="${MAX_OPTIONAL}" placeholder="1. Escribí los nombres. 2. Cambié el tema a Azul. 3. Presioné “Descargar imagen”."></textarea>
                </label>
                <label class="report-field">
                    <span class="report-label">Su nombre y apellido <em>(opcional, es para saber con quién hablar)</em></span>
                    <input id="report-name" type="text" maxlength="${MAX_NAME}" autocomplete="name" placeholder="Ejemplo: Ana García">
                </label>
                <label class="report-check">
                    <input id="report-include-tech" type="checkbox" checked>
                    <span>Incluir detalles técnicos del dispositivo <strong>(recomendado)</strong>. Nos ayudan a encontrar la falla mucho más rápido.</span>
                </label>
                <details class="report-details" id="report-details">
                    <summary>Ver exactamente qué detalles se enviarán...</summary>
                    <p>Solo incluye datos del dispositivo, del navegador y un resumen del programa. No incluye los nombres ni los textos que escribió en los apartados.</p>
                    <pre id="report-preview" tabindex="0">Recopilando detalles…</pre>
                </details>
                <div class="report-send-block">
                    <p class="report-send-title">Enviar el reporte por:</p>
                    <div class="report-send-grid">
                        <button type="button" class="report-send report-send--mail" data-report-send="email">
                            <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M3 7l9 6 9-6"></path></svg>
                            <span>Correo electrónico</span>
                        </button>
                        <button type="button" class="report-send report-send--whatsapp" data-report-send="whatsapp">
                            <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"></path><path d="M8 12h.01"></path><path d="M12 12h.01"></path><path d="M16 12h.01"></path></svg>
                            <span>WhatsApp</span>
                        </button>
                        <button type="button" class="report-send report-send--sms" data-report-send="sms">
                            <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2"></rect><path d="M11 18h2"></path></svg>
                            <span>SMS</span>
                        </button>
                    </div>
                    <button type="button" class="report-send report-send--copy" data-report-send="copy">
                        <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>
                        <span>¡Copiar reporte!</span>
                    </button>
                    <button type="button" class="report-send report-send--copy report-remote" data-remote-open hidden>
                        <svg class="icon w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"></rect><path d="M8 21h8"></path><path d="M12 17v4"></path><path d="M9 7l6 3-2.4.9L11.7 13.4z"></path></svg>
                        <span>Asistencia remota</span>
                    </button>
                    <div id="report-status" class="report-status" role="status" aria-live="polite" hidden></div>
                </div>
                <p class="report-contact">
                    Contacto directo:
                    <a href="mailto:${SUPPORT.email}">${SUPPORT.email}</a>
                    ·
                    <a href="tel:${SUPPORT.phoneSms}">${SUPPORT.phoneDisplay}</a>
                </p>
            </div>
        </form>`;
    }

    function createButton() {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'btn-report';
        button.className = 'report-fab';
        button.setAttribute('aria-label', 'Reportar un problema');
        button.setAttribute('aria-haspopup', 'dialog');
        button.title = 'Reportar un problema';
        button.innerHTML = '<svg class="icon w-5 h-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 4.3L2.8 17.4a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"></path><path d="M12 9.5v4"></path><path d="M12 17h.01"></path></svg>';
        return button;
    }

    function createDialog() {
        const element = document.createElement('dialog');
        element.id = 'report-dialog';
        element.className = 'report-dialog';
        element.setAttribute('aria-labelledby', 'report-title');
        element.dataset.noSwipe = '';
        element.innerHTML = template();
        return element;
    }

    function lockScroll(locked) {
        const root = document.documentElement;
        if (locked) root.style.setProperty('--scrollbar-width', `${window.innerWidth - root.clientWidth}px`);
        root.classList.toggle('report-open', locked);
    }

    async function open() {
        if (dialog.open) return;
        lockScroll(true);
        dialog.showModal();
        elements.status.hidden = true;
        elements.preview.textContent = 'Recopilando detalles…';
        // elements.description.focus();
        highEntropy = await readHighEntropy();
        refreshPreview();
    }

    function bind() {
        elements.description.addEventListener('input', updateCount);
        elements.includeTech.addEventListener('change', refreshPreview);
        elements.details.addEventListener('toggle', () => {
            if (elements.details.open) refreshPreview();
        });
        dialog.addEventListener('click', event => {
            if (event.target === dialog || event.target.closest('[data-report-close]')) dialog.close();
        });
        dialog.addEventListener('close', () => lockScroll(false));
        dialog.addEventListener('cancel', () => lockScroll(false));
        const remoteButton = dialog.querySelector('[data-remote-open]');
        remoteButton.hidden = !ServiceProgram.remoteDialog?.supported();
        remoteButton.addEventListener('click', () => ServiceProgram.remoteDialog.open());
        dialog.querySelectorAll('[data-report-send]').forEach(button => {
            button.addEventListener('click', () => {
                const action = button.dataset.reportSend;
                if (action === 'email') sendByEmail();
                else if (action === 'whatsapp') sendByWhatsApp();
                else if (action === 'sms') sendBySms();
                else copyReport();
            });
        });
    }

    function init(config) {
        if (typeof HTMLDialogElement === 'undefined') return;
        options = config;
        const button = createButton();
        dialog = createDialog();
        document.body.append(button, dialog);
        elements = {
            type: dialog.querySelector('#report-type'),
            description: dialog.querySelector('#report-description'),
            help: dialog.querySelector('#report-help'),
            count: dialog.querySelector('#report-count'),
            expected: dialog.querySelector('#report-expected'),
            steps: dialog.querySelector('#report-steps'),
            name: dialog.querySelector('#report-name'),
            includeTech: dialog.querySelector('#report-include-tech'),
            details: dialog.querySelector('#report-details'),
            preview: dialog.querySelector('#report-preview'),
            status: dialog.querySelector('#report-status')
        };
        bind();
        button.addEventListener('click', open);
    }

    ServiceProgram.report = Object.freeze({ init });
})();
// Created by: @xorodev (CipherCoreDev). 2026