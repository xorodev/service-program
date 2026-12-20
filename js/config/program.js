(() => {
    'use strict';

    const icon = paths => `<svg class="icon w-4 h-4" viewBox="0 0 24 24">${paths}</svg>`;

    const LEADER = 'Líder';
    const MASTER_OF_CEREMONIES = 'Maestro de Ceremonía';
    const EVERYONE = 'Todos';
    const TO_BE_DEFINED = '(Pendiente...)';
    const OMIT = 'Omitir';
    const PRESET_LABELS = Object.freeze({ [TO_BE_DEFINED]: 'Pendiente' });

    const COMMON_PRESETS = [LEADER, MASTER_OF_CEREMONIES];

    const FIELDS = [
        {
            id: 'host',
            label: 'Maestro de Ceremonía',
            presets: [LEADER],
            icon: icon('<circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"></path>')
        },
        {
            id: 'welcome',
            label: 'Bienvenida',
            presets: COMMON_PRESETS,
            icon: icon('<circle cx="12" cy="12" r="9"></circle><path d="M8.5 13.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8"></path><circle cx="9" cy="10" r="1" class="icon-fill"></circle><circle cx="15" cy="10" r="1" class="icon-fill"></circle>')
        },
        {
            id: 'openingPrayer',
            label: 'Oración inicial',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M12 3c-2.5 2.6-4 5.4-4 8.5V17l4 4 4-4v-5.5C16 8.4 14.5 5.6 12 3z"></path><path d="M12 8v13"></path>')
        },
        {
            id: 'reading',
            label: 'Lectura bíblica',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M4 5.5c0-1 .8-1.5 2-1.5h5.5v15H6c-1.2 0-2 .5-2 1.5z"></path><path d="M20 5.5c0-1-.8-1.5-2-1.5h-5.5v15H18c1.2 0 2 .5 2 1.5z"></path>')
        },
        {
            id: 'jubileeSongs',
            label: 'Coros de júbilo',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M9 18V5l10-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="16" cy="16" r="3"></circle>')
        },
        {
            id: 'guestsIntroduction',
            label: 'Presentación de invitados',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>')
        },
        {
            id: 'teaching',
            label: 'Enseñanza',
            presets: COMMON_PRESETS,
            icon: icon('<rect x="3" y="4" width="18" height="12" rx="1"></rect><path d="M8 20h8M12 16v4"></path>')
        },
        {
            id: 'offeringMotivation',
            label: 'Motivación de la ofrenda',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M12 21s-7-4.4-9.5-8.5C1 9 2 5 6 5c2 0 3.5 1.2 6 4.5C14.5 6.2 16 5 18 5c4 0 5 4 3.5 7.5C19 16.6 12 21 12 21z" class="icon-fill"></path>')
        },
        {
            id: 'offeringCollection',
            label: 'Recolecta de ofrenda',
            presets: COMMON_PRESETS,
            icon: icon('<rect x="3" y="8" width="18" height="13" rx="1"></rect><rect x="3" y="4" width="18" height="4" rx="1"></rect><path d="M12 4v17"></path><path d="M12 4C10.5 1.5 7 1.5 7 4s2.5 0 5 0zM12 4c1.5-2.5 5-2.5 5 0s-2.5 0-5 0z"></path>')
        },
        {
            id: 'offeringSongs',
            label: 'Coros para la ofrenda',
            presets: COMMON_PRESETS,
            icon: icon('<rect x="9" y="2" width="6" height="11" rx="3"></rect><path d="M5 10a7 7 0 0 0 14 0"></path><path d="M12 17v4M8 21h8"></path>')
        },
        {
            id: 'attendance',
            label: 'Pasar lista',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1"></rect><path d="M9 14l2 2 4-4"></path>')
        },
        {
            id: 'announcements',
            label: 'Anuncios',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M3 11l18-5v12L3 14v-3z"></path><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"></path>')
        },
        {
            id: 'closingPrayer',
            label: 'Oración final',
            presets: COMMON_PRESETS,
            icon: icon('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"></path>')
        },
        {
            id: 'refreshments',
            label: 'Refrigerio',
            presets: [EVERYONE, ...COMMON_PRESETS],
            icon: icon('<path d="M17 8h1a4 4 0 0 1 0 8h-1"></path><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"></path><path d="M6 2v2M10 2v2M14 2v2"></path>')
        }
    ];

    const PROGRAM_FIELDS = FIELDS.map(field => Object.freeze({ ...field, presets: Object.freeze([...field.presets, TO_BE_DEFINED, OMIT]) }));

    ServiceProgram.programConfig = Object.freeze({
        STORAGE_KEY: 'service-program:v2',
        PLACEHOLDER_TEXT: 'Ingrese el nombre aquí...',
        OMIT_VALUE: OMIT,
        PENDING_VALUE: TO_BE_DEFINED,
        PRESET_LABELS,
        MIN_VALUE_LENGTH: 3,
        MAX_VALUE_LENGTH: 30,
        DEFAULT_TITLE: 'Programa de Culto',
        MIN_TITLE_LENGTH: 3,
        MAX_TITLE_LENGTH: 30,
        LOGO_SIZES: Object.freeze({
            small: Object.freeze({ label: 'Pequeño', px: 44 }),
            medium: Object.freeze({ label: 'Mediano', px: 60 }),
            large: Object.freeze({ label: 'Grande', px: 76 }),
            custom: Object.freeze({ label: 'Personalizado', px: null })
        }),
        LOGO_SIZE_LIMITS: Object.freeze({ MIN_PX: 44, MAX_PX: 128, STEP_PX: 1, DEFAULT_CUSTOM_PX: 60 }),
        DEFAULT_LOGO_SIZE: 'small',
        LOGO_BORDER: Object.freeze({
            MODES: Object.freeze({ THEME: 'theme', DOMINANT: 'dominant', CUSTOM: 'custom' }),
            DEFAULT_MODE: 'theme',
            DEFAULT_CUSTOM_COLOR: '#d4af37',
            COLOR_PATTERN: /^#[0-9a-f]{6}$/i,
            SAMPLE_PX: 64,
            ALPHA_MIN: 128,
            CHANNEL_SHIFT: 4
        }),
        LOGO: Object.freeze({
            STORAGE_KEY: 'service-program:logo-v1',
            OUTPUT_SIZE: 512,
            MIN_SOURCE_PX: 64,
            RECOMMENDED_PX: 512,
            MAX_FILE_BYTES: 10 * 1024 * 1024,
            MAX_ZOOM: 6,
            ACCEPT: 'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/svg+xml,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg'
        }),
        SYNC: Object.freeze({
            PREFIX: 'SPS',
            FORMAT_VERSION: 1,
            MAX_CODE_LENGTH: 2600,
            MAX_MODULES: 129,
            REMEMBERED_CODES: 20,
            QUIET_MODULES: 4,
            DISPLAY_PX: 560,
            DOWNLOAD_PX: 1080,
            FILE_NAME: 'exported-code-qr_pds.png',
            DATA_FILE_NAME: 'exported-logo_pds.spsync',
            DATA_FILE_EXTENSION: '.spsync',
            DATA_FILE_PREFIX: 'SPF',
            MAX_DATA_FILE_BYTES: 3 * 1024 * 1024,
            DATA_SHARE_TEXT: 'Archivo para sincronizar los datos y el logotipo del Programa del Servicio. Ábralo en la página y elija «Recibir».',
            SHARE_TEXT: 'Código para sincronizar los datos para el Programa del Servicio. Ábralo en la página y elija «Recibir».',
            SCAN_INTERVAL_MS: 200,
            SCAN_BACKUP_EVERY: 5,
            SCAN_HINT_MS: 8000,
            SCAN_MAX_PX: 1280,
            IMAGE_MAX_PX: 1600,
            MAX_IMAGE_BYTES: 15 * 1024 * 1024,
            STATUS_MIN_MS: 4000,
            STATUS_MAX_MS: 26000,
            STATUS_MS_PER_CHARACTER: 60
        }),
        FOOTER: Object.freeze({
            quote: 'Gracias por su participación en los privilegios del Señor.',
            blessing: '¡Él les use con poder! 🙏'
        }),
        FIELDS: Object.freeze(PROGRAM_FIELDS),
        FIELD_BY_ID: Object.freeze(Object.fromEntries(PROGRAM_FIELDS.map(field => [field.id, field]))),
        DEFAULT_ORDER: Object.freeze(PROGRAM_FIELDS.map(field => field.id))
    });
})();
// Created by: @xorodev (CipherCoreDev). 2026