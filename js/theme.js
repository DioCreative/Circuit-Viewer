import { state } from './state.js';

export const THEMES = {
    light: {
        // Canvas & Three.js (hex numérico)
        bgHex: 0xf8fafc,
        bgCss: '#f8fafc',
        gridMain: 0xcbd5e1,
        gridSub: 0xe2e8f0,
        gateFill: 0xffffff,
        gateOutline: 0x1e293b,
        bubbleFill: 0xffffff,
        mosBubbleFill: 0xffffff,
        pinFill: 0xffffff,
        pinBorder: 0x1e293b,
        pinBorderHi: 0xdc2626,
        subBlockFill: 0xf8fafc,
        subGroupBorder: 0x64748b,
        cmosFrameFill: 0xffffff,
        cmosFrameBorder: 0x94a3b8,
        wireNeutral: 0x334155,
        wireLow: 0x334155,
        wireHigh: 0xdc2626,
        mosOn: 0xdc2626,
        mosOff: 0xcbd5e1,
        mosNeutral: 0x1e293b,
        gnd: 0x1e293b,

        // Texto & Acentos (CSS hex para sprites e SVG)
        textPrimary: '#0f172a',
        textSecondary: '#64748b',
        textHigh: '#dc2626',
        accent: '#0284c7',

        // Cronograma / Osciloscópio Digital
        timingBg: '#ffffff',
        timingLabelBg: '#f8fafc',
        timingGrid: '#e2e8f0',
        timingDivider: '#cbd5e1',
        timingRefLine: '#e2e8f0',
        timingText: '#0f172a',
        timingMuted: '#64748b',
        timingWaveLow: '#1f2937',
        timingWaveHigh: '#dc2626',
        timingGlitch: '#d97706',
        timingGlitchBg: 'rgba(245, 158, 11, 0.20)'
    },
    dark: {
        // Canvas & Three.js (YouTube Dark: carvão neutro sem tom azulado)
        bgHex: 0x0f0f0f,
        bgCss: '#0f0f0f',
        gridMain: 0x272727,
        gridSub: 0x181818,
        gateFill: 0x212121,
        gateOutline: 0x717171,
        bubbleFill: 0x212121,
        mosBubbleFill: 0x181818,
        pinFill: 0x212121,
        pinBorder: 0xaaaaaa,
        pinBorderHi: 0xff4e45,
        subBlockFill: 0x181818,
        subGroupBorder: 0x4d4d4d,
        cmosFrameFill: 0x181818,
        cmosFrameBorder: 0x3f3f3f,
        wireNeutral: 0xaaaaaa,
        wireLow: 0xaaaaaa,
        wireHigh: 0xff4e45,
        mosOn: 0xff4e45,
        mosOff: 0x3f3f3f,
        mosNeutral: 0xf1f1f1,
        gnd: 0xaaaaaa,

        // Texto & Acentos
        textPrimary: '#f1f1f1',
        textSecondary: '#aaaaaa',
        textHigh: '#ff4e45',
        accent: '#3ea6ff',

        // Cronograma / Osciloscópio Digital (YouTube Dark)
        timingBg: '#0f0f0f',
        timingLabelBg: '#181818',
        timingGrid: 'rgba(255, 255, 255, 0.08)',
        timingDivider: 'rgba(255, 255, 255, 0.16)',
        timingRefLine: 'rgba(255, 255, 255, 0.12)',
        timingText: '#f1f1f1',
        timingMuted: '#aaaaaa',
        timingWaveLow: '#9ca3af',
        timingWaveHigh: '#ff4e45',
        timingGlitch: '#facc15',
        timingGlitchBg: 'rgba(250, 204, 21, 0.20)'
    }
};

export function getActiveTheme() {
    return state.isDarkRender ? THEMES.dark : THEMES.light;
}