(() => {
    'use strict';

    const THEMES = {
        classic: {
            name: 'Dorado',
            dateIcon: 'icon w-3.5 h-3.5 mr-1.5 shrink-0 text-gold-400',
            selectionBg: '#d4af37',
            selectionText: '#0f172a',
            card: 'bg-slate-950 rounded-3xl p-6 border-2 border-gold-500/50 relative shadow-2xl',
            corner: 'text-gold-500/70',
            title: 'font-cinzel text-2xl font-black tracking-widest text-gold-400 uppercase text-center',
            date: 'font-medium text-slate-100 text-xs tracking-wide bg-slate-900 flex items-center justify-center px-3.5 rounded-full border border-gold-500/40',
            item: 'theme-item flex items-center justify-between gap-2 px-2.5 rounded-xl bg-slate-900 border border-slate-800',
            icon: 'theme-icon w-7 h-7 rounded-lg bg-gold-500/15 text-gold-400 flex items-center justify-center shrink-0',
            label: 'theme-label text-xs font-semibold text-slate-300',
            val: 'theme-val min-w-0 break-words font-bold text-white text-[13px] text-right',
            footer: 'text-center pt-3 border-t border-gold-500/40',
            quote: 'text-xs italic font-serif text-slate-300 mb-1.5',
            blessing: 'text-xs font-bold text-gold-400 tracking-wide uppercase',
            iconWrap: 'flex items-center justify-center w-11 h-11 rounded-full bg-gold-500/15 border border-gold-500/50 text-gold-400 mb-2',
            divL: 'h-[1px] w-14 bg-gradient-to-r from-transparent to-gold-500/70',
            divR: 'h-[1px] w-14 bg-gradient-to-l from-transparent to-gold-500/70',
            dove: 'text-gold-400 shrink-0 flex items-center justify-center'
        },
        royal: {
            name: 'Azul',
            dateIcon: 'icon w-3.5 h-3.5 mr-1.5 shrink-0 text-blue-200',
            selectionBg: '#60a5fa',
            selectionText: '#172554',
            card: 'bg-blue-950 rounded-3xl p-6 border-2 border-blue-400/50 relative shadow-2xl',
            corner: 'text-blue-400/70',
            title: 'font-cinzel text-2xl font-black tracking-widest text-blue-200 uppercase text-center',
            date: 'font-medium text-blue-50 text-xs tracking-wide bg-blue-900 flex items-center justify-center px-3.5 rounded-full border border-blue-400/40',
            item: 'theme-item flex items-center justify-between gap-2 px-2.5 rounded-xl bg-blue-900 border border-blue-800',
            icon: 'theme-icon w-7 h-7 rounded-lg bg-blue-400/15 text-blue-200 flex items-center justify-center shrink-0',
            label: 'theme-label text-xs font-semibold text-blue-200',
            val: 'theme-val min-w-0 break-words font-bold text-white text-[13px] text-right',
            footer: 'text-center pt-3 border-t border-blue-400/40',
            quote: 'text-xs italic font-serif text-blue-100 mb-1.5',
            blessing: 'text-xs font-bold text-blue-200 tracking-wide uppercase',
            iconWrap: 'flex items-center justify-center w-11 h-11 rounded-full bg-blue-400/15 border border-blue-400/50 text-blue-200 mb-2',
            divL: 'h-[1px] w-14 bg-gradient-to-r from-transparent to-blue-400/70',
            divR: 'h-[1px] w-14 bg-gradient-to-l from-transparent to-blue-400/70',
            dove: 'text-blue-200 shrink-0 flex items-center justify-center'
        },
        light: {
            name: 'Claro',
            dateIcon: 'icon w-3.5 h-3.5 mr-1.5 shrink-0 text-amber-800',
            selectionBg: '#fcd34d',
            selectionText: '#451a03',
            card: 'bg-amber-50 rounded-3xl p-6 border-2 border-amber-300 relative shadow-2xl',
            corner: 'text-amber-400',
            title: 'font-cinzel text-2xl font-black tracking-widest text-amber-900 uppercase text-center',
            date: 'font-medium text-amber-900 text-xs tracking-wide bg-amber-100 flex items-center justify-center px-3.5 rounded-full border border-amber-300',
            item: 'theme-item flex items-center justify-between gap-2 px-2.5 rounded-xl bg-white border border-amber-200 shadow-sm',
            icon: 'theme-icon w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0',
            label: 'theme-label text-xs font-semibold text-amber-900',
            val: 'theme-val min-w-0 break-words font-bold text-slate-900 text-[13px] text-right',
            footer: 'text-center pt-3 border-t border-amber-300',
            quote: 'text-xs italic font-serif text-amber-900 mb-1.5',
            blessing: 'text-xs font-bold text-amber-800 tracking-wide uppercase',
            iconWrap: 'flex items-center justify-center w-11 h-11 rounded-full bg-amber-100 border border-amber-300 text-amber-800 mb-2',
            divL: 'h-[1px] w-14 bg-gradient-to-r from-transparent to-amber-400',
            divR: 'h-[1px] w-14 bg-gradient-to-l from-transparent to-amber-400',
            dove: 'text-amber-700 shrink-0 flex items-center justify-center'
        }
    };

    const DEFAULT_EMBLEM = '<path d="M12 3v18M7 8h10"></path>';
    const DEFAULT_GLYPH = '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"></path>';

    const EMBLEMS = Object.freeze({
        flower: '<path d="M12 9.6C9.2 8 9.2 4.6 12 2.4c2.8 2.2 2.8 5.6 0 7.2z" transform="rotate(0 12 12)"></path><path d="M12 9.6C9.2 8 9.2 4.6 12 2.4c2.8 2.2 2.8 5.6 0 7.2z" transform="rotate(72 12 12)"></path><path d="M12 9.6C9.2 8 9.2 4.6 12 2.4c2.8 2.2 2.8 5.6 0 7.2z" transform="rotate(144 12 12)"></path><path d="M12 9.6C9.2 8 9.2 4.6 12 2.4c2.8 2.2 2.8 5.6 0 7.2z" transform="rotate(216 12 12)"></path><path d="M12 9.6C9.2 8 9.2 4.6 12 2.4c2.8 2.2 2.8 5.6 0 7.2z" transform="rotate(288 12 12)"></path><circle cx="12" cy="12" r="1.7"></circle>',
        sun: '<circle cx="12" cy="12" r="3.8"></circle><path d="M12 5.4L12 2.4M16.7 7.3L17.9 6.1M18.6 12L21.6 12M16.7 16.7L17.9 17.9M12 18.6L12 21.6M7.3 16.7L6.1 17.9M5.4 12L2.4 12M7.3 7.3L6.1 6.1"></path>',
        leaf: '<path d="M12 2.5L10 6.2L7 5.4L7.8 9.6L3.4 9.4L6.2 12.6L4.4 15.6L9.4 15L11.4 17.4L12.6 17.4L14.6 15L19.6 15.6L17.8 12.6L20.6 9.4L16.2 9.6L17 5.4L14 6.2z"></path><path d="M12 11v10.5"></path>',
        snowflake: '<path stroke-width="1.7" d="M12 12L12.0 2.0M12.0 5.4L14.1 3.5M12.0 5.4L9.9 3.5M12 12L3.3 7.0M6.3 8.7L5.7 6.0M6.3 8.7L3.6 9.6M12 12L3.3 17.0M6.3 15.3L3.6 14.4M6.3 15.3L5.7 18.0M12 12L12.0 22.0M12.0 18.6L9.9 20.5M12.0 18.6L14.1 20.5M12 12L20.7 17.0M17.7 15.3L18.3 18.0M17.7 15.3L20.4 14.4M12 12L20.7 7.0M17.7 8.7L20.4 9.6M17.7 8.7L18.3 6.0"></path>',
        tree: '<path d="M12 3.5l-3.6 5h2.2l-4 5h2.4L5.2 18.5h13.6l-3.8-5h2.4l-4-5h2.2z"></path><path d="M12 18.5v3"></path><path d="M12 1.2v.01"></path>',
        sparkles: '<path d="M11 4c.7 4.6 3.4 7.3 8 8-4.6.7-7.3 3.4-8 8-.7-4.6-3.4-7.3-8-8 4.6-.7 7.3-3.4 8-8z"></path><path d="M19.5 1.8c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z"></path><path d="M4.5 17.8c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z"></path>',
        heart: '<path d="M12 20.5C5.5 16 2.5 12.5 2.5 8.8 2.5 6 4.6 4 7.2 4c1.9 0 3.7 1 4.8 2.7C13.1 5 14.9 4 16.8 4c2.6 0 4.7 2 4.7 4.8 0 3.7-3 7.2-9.5 11.7z"></path><path d="M12 17.2C8.3 14.5 6 12 6 9.800 6 8.400 7 7.500 8.3 7.500c1.600 0 2.800 1 3.700 2.400.9-1.400 2.100-2.400 3.700-2.400C17 7.500 18 8.400 18 9.800c0 2.200-2.300 4.700-6 7.4z"></path>',
        tulip: '<path d="M12 21v-9"></path><path d="M7 4.5c0 5 2 8 5 8s5-3 5-8c-1.7.9-3 .3-5-1.2-2 1.500-3.3 2.1-5 1.2z"></path><path d="M12 18c-3.2 0-5-1.2-6-3.2 3.2 0 5 1.2 6 3.2zM12 17c2.600 0 4.400-1 5.400-2.800-2.800 0-4.600 1-5.400 2.800z"></path>',
        tie: '<path d="M9.6 3h4.8l-1 3.500h-2.8z"></path><path d="M10.6 6.500L8 19l4 2.500 4-2.500-2.6-12.500"></path><path d="M9.7 12h4.6M9.1 15.500h5.8"></path>',
        flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 .5 2 1.5 2.5 2 2.5 0-3 .5-5 1-8.5z"></path><path d="M12 20.5c-1.7 0-2.8-1.1-2.8-2.6 0-1.6 1.2-2.4 2.8-4 1.6 1.6 2.8 2.4 2.8 4 0 1.5-1.1 2.6-2.8 2.6z"></path>',
        wheat: '<path stroke-width="1.6" d="M12 22V8"></path><path stroke-width="1.6" d="M12 2c1.3 1.4 1.3 3.4 0 5.6-1.3-2.2-1.3-4.2 0-5.6z"></path><path stroke-width="1.6" d="M12 13.5c-1.7-.9-3.4-2.6-3.4-4.6 2.0.9 3.4 2.6 3.4 4.6zM12 13.5c1.7-.9 3.4-2.6 3.4-4.6-2.0.9-3.4 2.6-3.4 4.6zM12 19.5c-1.7-.9-3.4-2.6-3.4-4.6 2.0.9 3.4 2.6 3.4 4.6zM12 19.5c1.7-.9 3.4-2.6 3.4-4.6-2.0.9-3.4 2.6-3.4 4.6z"></path>',
        pumpkin: '<path d="M12 8C9.6 6.8 3 7.2 3 13.6c0 4 3.4 6.9 9 6.9s9-2.9 9-6.9C21 7.2 14.4 6.8 12 8z"></path><path d="M12 8c0-1.6.5-2.8 1.8-3.6"></path><path d="M14.5 5.200c.9-1.300 2.4-1.8 4-1.5-.2 1.6-1.5 2.5-4 1.5z"></path><path d="M7.5 11.2L10 13.2H5.8zM16.5 11.2l2.2 2h-4.4z"></path><path d="M7.6 16.1l1.6 1.3 1.4-1.3 1.4 1.3 1.4-1.3 1.4 1.3 1.6-1.3"></path>'
    });

    const HEART_GLYPH = '<path d="M12 21s-8-5-9.5-10C1.5 7.5 4 4 7.5 4c2 0 3.5 1 4.5 2.7C13 5 14.5 4 16.5 4 20 4 22.5 7.5 21.5 11 20 16 12 21 12 21z"></path>';

    function mode(meta, p) {
        return {
            name: meta.name,
            group: meta.group,
            emblem: meta.emblem,
            glyph: meta.glyph || DEFAULT_GLYPH,
            chip: p.chip,
            selectionBg: p.selectionBg,
            selectionText: p.selectionText,
            dateIcon: `icon w-3.5 h-3.5 mr-1.5 shrink-0 ${p.dateIcon}`,
            card: `rounded-3xl p-6 border-2 relative shadow-2xl ${p.card}`,
            corner: p.corner,
            title: `font-cinzel text-2xl font-black tracking-widest uppercase text-center ${p.title}`,
            date: `font-medium text-xs tracking-wide flex items-center justify-center px-3.5 rounded-full border ${p.date}`,
            item: `theme-item flex items-center justify-between gap-2 px-2.5 rounded-xl border ${p.item}`,
            icon: `theme-icon w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${p.icon}`,
            label: `theme-label text-xs font-semibold ${p.label}`,
            val: `theme-val min-w-0 break-words font-bold text-[13px] text-right ${p.val}`,
            footer: `text-center pt-3 border-t ${p.footer}`,
            quote: `text-xs italic font-serif mb-1.5 ${p.quote}`,
            blessing: `text-xs font-bold tracking-wide uppercase ${p.blessing}`,
            iconWrap: `flex items-center justify-center w-11 h-11 rounded-full border mb-2 ${p.iconWrap}`,
            divL: `h-[1px] w-14 bg-gradient-to-r from-transparent ${p.line}`,
            divR: `h-[1px] w-14 bg-gradient-to-l from-transparent ${p.line}`,
            dove: `shrink-0 flex items-center justify-center ${p.dove}`
        };
    }

    Object.assign(THEMES, {
        spring: mode({ name: 'Primavera', group: 'season', emblem: EMBLEMS.flower }, {
            chip: 'bg-lime-50 text-emerald-900 border-emerald-300',
            selectionBg: '#f9a8d4', selectionText: '#500724',
            card: 'bg-lime-50 border-emerald-300', corner: 'text-pink-400', title: 'text-emerald-900',
            date: 'text-emerald-900 bg-emerald-100 border-emerald-300', dateIcon: 'text-emerald-800',
            item: 'bg-white border-emerald-200 shadow-sm', icon: 'bg-pink-100 text-pink-700',
            label: 'text-emerald-900', val: 'text-slate-900', footer: 'border-emerald-300',
            quote: 'text-emerald-900', blessing: 'text-pink-700',
            iconWrap: 'bg-pink-100 border-pink-300 text-pink-700', line: 'to-pink-300', dove: 'text-pink-500'
        }),
        summer: mode({ name: 'Verano', group: 'season', emblem: EMBLEMS.sun }, {
            chip: 'bg-teal-950 text-amber-300 border-amber-400/50',
            selectionBg: '#fbbf24', selectionText: '#042f2e',
            card: 'bg-teal-950 border-amber-400/60', corner: 'text-amber-400/70', title: 'text-amber-300',
            date: 'text-teal-50 bg-teal-900 border-amber-400/40', dateIcon: 'text-amber-300',
            item: 'bg-teal-900 border-teal-800', icon: 'bg-amber-400/15 text-amber-300',
            label: 'text-teal-100', val: 'text-white', footer: 'border-amber-400/40',
            quote: 'text-teal-100', blessing: 'text-amber-300',
            iconWrap: 'bg-amber-400/15 border-amber-400/50 text-amber-300', line: 'to-amber-400/70', dove: 'text-amber-300'
        }),
        autumn: mode({ name: 'Otoño', group: 'season', emblem: EMBLEMS.leaf }, {
            chip: 'bg-orange-950 text-orange-300 border-orange-500/50',
            selectionBg: '#fb923c', selectionText: '#431407',
            card: 'bg-orange-950 border-orange-500/50', corner: 'text-orange-400/70', title: 'text-orange-300',
            date: 'text-orange-50 bg-orange-900 border-orange-400/40', dateIcon: 'text-orange-300',
            item: 'bg-orange-900 border-orange-800', icon: 'bg-amber-400/15 text-amber-300',
            label: 'text-orange-100', val: 'text-white', footer: 'border-orange-400/40',
            quote: 'text-orange-100', blessing: 'text-amber-300',
            iconWrap: 'bg-orange-400/15 border-orange-400/50 text-orange-300', line: 'to-orange-400/70', dove: 'text-amber-300'
        }),
        winter: mode({ name: 'Invierno', group: 'season', emblem: EMBLEMS.snowflake }, {
            chip: 'bg-sky-50 text-sky-900 border-sky-300',
            selectionBg: '#7dd3fc', selectionText: '#082f49',
            card: 'bg-sky-50 border-sky-300', corner: 'text-sky-400', title: 'text-sky-950',
            date: 'text-sky-900 bg-sky-100 border-sky-300', dateIcon: 'text-sky-800',
            item: 'bg-white border-sky-200 shadow-sm', icon: 'bg-sky-100 text-sky-700',
            label: 'text-sky-900', val: 'text-slate-900', footer: 'border-sky-300',
            quote: 'text-sky-900', blessing: 'text-sky-700',
            iconWrap: 'bg-sky-100 border-sky-300 text-sky-700', line: 'to-sky-400', dove: 'text-sky-500'
        }),
        christmas: mode({ name: 'Navidad', group: 'event', emblem: EMBLEMS.tree }, {
            chip: 'bg-red-950 text-green-300 border-green-500/50',
            selectionBg: '#4ade80', selectionText: '#450a0a',
            card: 'bg-red-950 border-green-500/60', corner: 'text-green-400/70', title: 'text-amber-200',
            date: 'text-red-50 bg-red-900 border-green-500/40', dateIcon: 'text-green-300',
            item: 'bg-red-900 border-red-800', icon: 'bg-green-500/20 text-green-300',
            label: 'text-red-100', val: 'text-white', footer: 'border-green-500/40',
            quote: 'text-red-100', blessing: 'text-green-300',
            iconWrap: 'bg-green-500/15 border-green-400/50 text-green-300', line: 'to-green-500/70', dove: 'text-amber-300'
        }),
        newyear: mode({ name: 'Año Nuevo', group: 'event', emblem: EMBLEMS.sparkles }, {
            chip: 'bg-zinc-950 text-amber-200 border-zinc-300/50',
            selectionBg: '#fde68a', selectionText: '#18181b',
            card: 'bg-zinc-950 border-zinc-300/50', corner: 'text-zinc-300/70', title: 'text-amber-200',
            date: 'text-zinc-100 bg-zinc-900 border-zinc-300/40', dateIcon: 'text-amber-200',
            item: 'bg-zinc-900 border-zinc-800', icon: 'bg-amber-200/15 text-amber-200',
            label: 'text-zinc-300', val: 'text-white', footer: 'border-zinc-300/40',
            quote: 'text-zinc-300', blessing: 'text-amber-200',
            iconWrap: 'bg-amber-200/15 border-amber-200/50 text-amber-200', line: 'to-zinc-300/70', dove: 'text-amber-200'
        }),
        valentine: mode({ name: 'Amor y Amistad', group: 'event', emblem: EMBLEMS.heart, glyph: HEART_GLYPH }, {
            chip: 'bg-rose-50 text-rose-900 border-rose-300',
            selectionBg: '#fda4af', selectionText: '#4c0519',
            card: 'bg-rose-50 border-rose-300', corner: 'text-rose-400', title: 'text-rose-900',
            date: 'text-rose-900 bg-rose-100 border-rose-300', dateIcon: 'text-rose-800',
            item: 'bg-white border-rose-200 shadow-sm', icon: 'bg-rose-100 text-rose-700',
            label: 'text-rose-900', val: 'text-slate-900', footer: 'border-rose-300',
            quote: 'text-rose-900', blessing: 'text-rose-700',
            iconWrap: 'bg-rose-100 border-rose-300 text-rose-700', line: 'to-rose-300', dove: 'text-rose-500'
        }),
        easter: mode({ name: 'Semana Santa', group: 'event', emblem: DEFAULT_EMBLEM }, {
            chip: 'bg-purple-950 text-purple-200 border-purple-300/50',
            selectionBg: '#d8b4fe', selectionText: '#3b0764',
            card: 'bg-purple-950 border-purple-300/50', corner: 'text-purple-300/70', title: 'text-purple-200',
            date: 'text-purple-50 bg-purple-900 border-purple-300/40', dateIcon: 'text-purple-200',
            item: 'bg-purple-900 border-purple-800', icon: 'bg-purple-300/15 text-purple-200',
            label: 'text-purple-200', val: 'text-white', footer: 'border-purple-300/40',
            quote: 'text-purple-100', blessing: 'text-purple-200',
            iconWrap: 'bg-purple-300/15 border-purple-300/50 text-purple-200', line: 'to-purple-300/70', dove: 'text-purple-200'
        }),
        mother: mode({ name: 'Día de la Madre', group: 'event', emblem: EMBLEMS.tulip }, {
            chip: 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-300',
            selectionBg: '#f0abfc', selectionText: '#4a044e',
            card: 'bg-fuchsia-50 border-fuchsia-300', corner: 'text-fuchsia-400', title: 'text-fuchsia-900',
            date: 'text-fuchsia-900 bg-fuchsia-100 border-fuchsia-300', dateIcon: 'text-fuchsia-800',
            item: 'bg-white border-fuchsia-200 shadow-sm', icon: 'bg-fuchsia-100 text-fuchsia-700',
            label: 'text-fuchsia-900', val: 'text-slate-900', footer: 'border-fuchsia-300',
            quote: 'text-fuchsia-900', blessing: 'text-fuchsia-700',
            iconWrap: 'bg-fuchsia-100 border-fuchsia-300 text-fuchsia-700', line: 'to-fuchsia-300', dove: 'text-fuchsia-500'
        }),
        father: mode({ name: 'Día del Padre', group: 'event', emblem: EMBLEMS.tie }, {
            chip: 'bg-slate-100 text-slate-800 border-slate-400',
            selectionBg: '#94a3b8', selectionText: '#0f172a',
            card: 'bg-slate-100 border-slate-400', corner: 'text-slate-500', title: 'text-slate-900',
            date: 'text-slate-800 bg-slate-200 border-slate-400', dateIcon: 'text-slate-700',
            item: 'bg-white border-slate-300 shadow-sm', icon: 'bg-slate-200 text-slate-700',
            label: 'text-slate-800', val: 'text-slate-900', footer: 'border-slate-400',
            quote: 'text-slate-700', blessing: 'text-slate-700',
            iconWrap: 'bg-slate-200 border-slate-400 text-slate-700', line: 'to-slate-400', dove: 'text-slate-500'
        }),
        pentecost: mode({ name: 'Pentecostés', group: 'event', emblem: EMBLEMS.flame }, {
            chip: 'bg-orange-50 text-red-800 border-red-300',
            selectionBg: '#fca5a5', selectionText: '#450a0a',
            card: 'bg-orange-50 border-red-300', corner: 'text-red-400', title: 'text-red-800',
            date: 'text-red-900 bg-red-100 border-red-300', dateIcon: 'text-red-700',
            item: 'bg-white border-red-200 shadow-sm', icon: 'bg-red-100 text-red-700',
            label: 'text-red-900', val: 'text-slate-900', footer: 'border-red-300',
            quote: 'text-red-900', blessing: 'text-red-700',
            iconWrap: 'bg-red-100 border-red-300 text-red-700', line: 'to-red-300', dove: 'text-orange-500'
        }),
        thanksgiving: mode({ name: 'Acción de Gracias', group: 'event', emblem: EMBLEMS.wheat }, {
            chip: 'bg-stone-950 text-amber-400 border-amber-600/50',
            selectionBg: '#fbbf24', selectionText: '#0c0a09',
            card: 'bg-stone-950 border-amber-600/50', corner: 'text-amber-500/70', title: 'text-amber-400',
            date: 'text-stone-100 bg-stone-900 border-amber-600/40', dateIcon: 'text-amber-400',
            item: 'bg-stone-900 border-stone-800', icon: 'bg-amber-500/15 text-amber-400',
            label: 'text-stone-300', val: 'text-white', footer: 'border-amber-600/40',
            quote: 'text-stone-300', blessing: 'text-amber-400',
            iconWrap: 'bg-amber-500/15 border-amber-500/50 text-amber-400', line: 'to-amber-500/70', dove: 'text-amber-400'
        }),
        halloween: mode({ name: 'Halloween', group: 'event', emblem: EMBLEMS.pumpkin }, {
            chip: 'bg-neutral-950 text-orange-400 border-orange-500/50',
            selectionBg: '#fb923c', selectionText: '#0a0a0a',
            card: 'bg-neutral-950 border-orange-500/60', corner: 'text-orange-500/70', title: 'text-orange-400',
            date: 'text-orange-50 bg-neutral-900 border-orange-500/40', dateIcon: 'text-orange-400',
            item: 'bg-neutral-900 border-neutral-800', icon: 'bg-orange-500/15 text-orange-400',
            label: 'text-neutral-300', val: 'text-white', footer: 'border-orange-500/40',
            quote: 'text-neutral-300', blessing: 'text-purple-300',
            iconWrap: 'bg-orange-500/15 border-orange-500/50 text-orange-400', line: 'to-orange-500/70', dove: 'text-purple-300'
        })
    });

    const MODE_ORDER = Object.freeze([
        'spring', 'summer', 'autumn', 'winter',
        'newyear', 'valentine', 'easter', 'mother', 'pentecost', 'father', 'halloween', 'thanksgiving', 'christmas'
    ]);

    const GROUP_LABELS = Object.freeze({ season: 'Estaciones del año', event: 'Eventos y fechas especiales' });

    ServiceProgram.themeConfig = Object.freeze({
        DEFAULT_THEME: 'classic',
        DEFAULT_EMBLEM,
        DEFAULT_GLYPH,
        GROUP_LABELS,
        MODE_ORDER,
        THEMES: Object.freeze(THEMES)
    });
})();
// Created by: @xorodev (CipherCoreDev). 2026