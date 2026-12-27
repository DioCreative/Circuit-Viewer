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
        accent: '#0284c7'
    },
    dark: {
        // Canvas & Three.js (Obsidian CAD)
        bgHex: 0x0b0f19,
        bgCss: '#0b0f19',
        gridMain: 0x1e293b,
        gridSub: 0x131a29,
        gateFill: 0x161e2e,
        gateOutline: 0x64748b,
        bubbleFill: 0x161e2e,
        mosBubbleFill: 0x111827,
        pinFill: 0x161e2e,
        pinBorder: 0x94a3b8,
        pinBorderHi: 0xfb7185,
        subBlockFill: 0x161e2e,
        subGroupBorder: 0x475569,
        cmosFrameFill: 0x111827,
        cmosFrameBorder: 0x334155,
        wireNeutral: 0x94a3b8,
        wireLow: 0x94a3b8,
        wireHigh: 0xfb7185,
        mosOn: 0xfb7185,
        mosOff: 0x334155,
        mosNeutral: 0xe2e8f0,
        gnd: 0x94a3b8,

        // Texto & Acentos
        textPrimary: '#f1f5f9',
        textSecondary: '#94a3b8',
        textHigh: '#fb7185',
        accent: '#38bdf8'
    }
};

export function getActiveTheme() {
    return state.isDarkRender ? THEMES.dark : THEMES.light;
}