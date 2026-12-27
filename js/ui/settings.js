import * as THREE from 'three';
import { state } from '../state.js';
import { THEMES } from '../theme.js';
import { applyThemeMaterials } from '../render/materials.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { fitCameraToCircuit } from '../render/scene.js';
import { drawTimingDiagram } from './timingDiagram.js';
import { showToast } from './controls.js';

const STORAGE_KEY = 'logisim_cmos_settings_v1';

export const DEFAULT_SETTINGS = {
    theme: 'light',             // 'light' | 'dark'
    showGrid: true,             // true | false
    logicFamily: 'cmos',        // 'cmos' | 'rtl' (RTL preparado para próxima fase)
    defaultCamera: '2d',        // '2d' | '3d'
    slowMoDelayMs: 700,         // 350 | 700 | 1400 | 0
    autoCenterOnSidebar: true   // true | false
};

export const settings = { ...DEFAULT_SETTINGS };

export function loadSettings() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            Object.assign(settings, DEFAULT_SETTINGS, parsed);
        }
    } catch (err) {
        console.warn('Não foi possível ler definições do localStorage:', err);
    }
    return settings;
}

export function saveSettings() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (err) {
        console.warn('Não foi possível guardar definições no localStorage:', err);
    }
}

export function applyGridVisibility() {
    const isDark = settings.theme === 'dark';
    if (state.gridHelper) state.gridHelper.visible = settings.showGrid && !isDark;
    if (state.darkGridHelper) state.darkGridHelper.visible = settings.showGrid && isDark;
}

export function applyTheme(themeName, { skipRender = false } = {}) {
    const isDark = themeName === 'dark';
    settings.theme = isDark ? 'dark' : 'light';
    document.documentElement.dataset.theme = settings.theme;

    const palette = isDark ? THEMES.dark : THEMES.light;
    if (state.scene) {
        state.scene.background = new THREE.Color(palette.bgHex);
    }
    applyThemeMaterials(isDark);
    applyGridVisibility();

    if (!skipRender && state.loadedCircuits.length > 0) {
        renderActiveCircuit(false);
    }
    drawTimingDiagram();
}

export function applyAllSettings({ skipRender = false } = {}) {
    applyTheme(settings.theme, { skipRender });

    // Sincronizar velocidade da Câmara Lenta com o seletor da barra superior
    state.slowMoDelayMs = settings.slowMoDelayMs;
    const topSlowMoSelect = document.getElementById('slowmo-speed');
    if (topSlowMoSelect) topSlowMoSelect.value = String(settings.slowMoDelayMs);

    updateSettingsModalUI();
}

export function updateSettingsModalUI() {
    const activeCls = 'py-1.5 px-2.5 rounded-sm text-xs font-semibold bg-white text-gray-900 shadow-sm';
    const idleCls = 'py-1.5 px-2.5 rounded-sm text-xs font-medium text-gray-600 hover:text-gray-900';

    const btnLight = document.getElementById('btn-set-theme-light');
    const btnDark = document.getElementById('btn-set-theme-dark');
    if (btnLight && btnDark) {
        btnLight.className = (settings.theme === 'light' ? activeCls : idleCls) + ' flex-1 inline-flex items-center justify-center gap-1.5';
        btnDark.className = (settings.theme === 'dark' ? activeCls : idleCls) + ' flex-1 inline-flex items-center justify-center gap-1.5';
    }

    const btnCmos = document.getElementById('btn-set-family-cmos');
    const btnRtl = document.getElementById('btn-set-family-rtl');
    if (btnCmos && btnRtl) {
        btnCmos.className = (settings.logicFamily === 'cmos' ? activeCls : idleCls) + ' flex-1';
        btnRtl.className = (settings.logicFamily === 'rtl' ? activeCls : idleCls) + ' flex-1 inline-flex items-center justify-center gap-1.5';
    }

    const btnCam2d = document.getElementById('btn-set-cam-2d');
    const btnCam3d = document.getElementById('btn-set-cam-3d');
    if (btnCam2d && btnCam3d) {
        btnCam2d.className = (settings.defaultCamera === '2d' ? activeCls : idleCls) + ' flex-1';
        btnCam3d.className = (settings.defaultCamera === '3d' ? activeCls : idleCls) + ' flex-1';
    }

    const gridChk = document.getElementById('set-show-grid');
    if (gridChk) gridChk.checked = !!settings.showGrid;

    const autoCenterChk = document.getElementById('set-autocenter-sidebar');
    if (autoCenterChk) autoCenterChk.checked = !!settings.autoCenterOnSidebar;

    const slowMoSel = document.getElementById('set-slowmo-speed');
    if (slowMoSel) slowMoSel.value = String(settings.slowMoDelayMs);
}

export function openSettingsModal() {
    updateSettingsModalUI();
    document.getElementById('settings-modal').classList.remove('hidden');
}

export function closeSettingsModal() {
    document.getElementById('settings-modal').classList.add('hidden');
}

export function resetSettings() {
    Object.assign(settings, DEFAULT_SETTINGS);
    saveSettings();
    applyAllSettings();
    showToast('Definições repostas para os valores padrão.');
}

export function bindSettingsUI() {
    const btnOpen = document.getElementById('btn-open-settings');
    if (btnOpen) btnOpen.addEventListener('click', openSettingsModal);

    const btnClose = document.getElementById('btn-close-settings');
    const btnDone = document.getElementById('btn-settings-done');
    const modal = document.getElementById('settings-modal');
    if (btnClose) btnClose.addEventListener('click', closeSettingsModal);
    if (btnDone) btnDone.addEventListener('click', closeSettingsModal);
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target.id === 'settings-modal') closeSettingsModal();
        });
    }

    document.getElementById('btn-set-theme-light')?.addEventListener('click', () => {
        applyTheme('light');
        saveSettings();
        updateSettingsModalUI();
    });

    document.getElementById('btn-set-theme-dark')?.addEventListener('click', () => {
        applyTheme('dark');
        saveSettings();
        updateSettingsModalUI();
    });

    document.getElementById('set-show-grid')?.addEventListener('change', (e) => {
        settings.showGrid = e.target.checked;
        applyGridVisibility();
        saveSettings();
    });

    document.getElementById('btn-set-family-cmos')?.addEventListener('click', () => {
        settings.logicFamily = 'cmos';
        saveSettings();
        updateSettingsModalUI();
    });

    document.getElementById('btn-set-family-rtl')?.addEventListener('click', () => {
        showToast('Modo RTL (Resistência-Transístor) chega na próxima atualização.');
    });

    document.getElementById('btn-set-cam-2d')?.addEventListener('click', () => {
        settings.defaultCamera = '2d';
        saveSettings();
        updateSettingsModalUI();
        fitCameraToCircuit(true);
    });

    document.getElementById('btn-set-cam-3d')?.addEventListener('click', () => {
        settings.defaultCamera = '3d';
        saveSettings();
        updateSettingsModalUI();
        fitCameraToCircuit(false);
    });

    document.getElementById('set-slowmo-speed')?.addEventListener('change', (e) => {
        const val = parseInt(e.target.value, 10);
        settings.slowMoDelayMs = isNaN(val) ? 700 : val;
        state.slowMoDelayMs = settings.slowMoDelayMs;
        const topSel = document.getElementById('slowmo-speed');
        if (topSel) topSel.value = String(settings.slowMoDelayMs);
        saveSettings();
    });

    document.getElementById('set-autocenter-sidebar')?.addEventListener('change', (e) => {
        settings.autoCenterOnSidebar = e.target.checked;
        saveSettings();
    });

    document.getElementById('btn-settings-reset')?.addEventListener('click', resetSettings);
}