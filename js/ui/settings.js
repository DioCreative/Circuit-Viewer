import * as THREE from 'three';
import { state } from '../state.js';
import { getActiveTheme } from '../theme.js';
import { applyThemeMaterials } from '../render/materials.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { fitCameraToCircuit } from '../render/scene.js';
import { drawTimingDiagram } from './timingDiagram.js';
import { showInspectorFor } from './inspector.js';
import { refreshLiveTheory } from './liveTheory.js';

const STORAGE_KEY = 'logisim_cmos_settings_v1';

export const DEFAULT_SETTINGS = {
    theme: 'light',            // 'light' | 'dark'
    showGrid: true,            // boolean
    transistorFamily: 'cmos',  // 'cmos' | 'rtl'
    defaultCamera: '2d',       // '2d' | '3d'
    slowMoDelayMs: 700,        // 350 | 700 | 1400 | 0
    autoCenterOnSidebar: true  // boolean
};

export const settings = { ...DEFAULT_SETTINGS };

/**
 * Carrega as definições guardadas em localStorage com validação de tipos
 * para garantir compatibilidade mesmo se a estrutura evoluir.
 */
export function loadSettings() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;

        if (parsed.theme === 'light' || parsed.theme === 'dark') {
            settings.theme = parsed.theme;
        }
        if (typeof parsed.showGrid === 'boolean') {
            settings.showGrid = parsed.showGrid;
        }
        if (parsed.transistorFamily === 'cmos' || parsed.transistorFamily === 'rtl') {
            settings.transistorFamily = parsed.transistorFamily;
        }
        if (parsed.defaultCamera === '2d' || parsed.defaultCamera === '3d') {
            settings.defaultCamera = parsed.defaultCamera;
        }
        if ([0, 350, 700, 1400].includes(Number(parsed.slowMoDelayMs))) {
            settings.slowMoDelayMs = Number(parsed.slowMoDelayMs);
        }
        if (typeof parsed.autoCenterOnSidebar === 'boolean') {
            settings.autoCenterOnSidebar = parsed.autoCenterOnSidebar;
        }
    } catch (err) {
        console.warn('Erro ao ler definições de localStorage:', err);
    }
}

export function saveSettings() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (err) {
        console.warn('Erro ao guardar definições em localStorage:', err);
    }
}

/**
 * Aplica as definições atuais ao DOM, Three.js, materiais, grelha, osciloscópio e controlos.
 */
export function applySettings({ reRender = true, applyCamera = false } = {}) {
    const isDark = settings.theme === 'dark';
    state.isDarkRender = isDark;
    document.documentElement.setAttribute('data-theme', settings.theme);

    // Sincronizar velocidade da câmara lenta com o estado e a barra superior
    state.slowMoDelayMs = settings.slowMoDelayMs;
    const topSlowMoSelect = document.getElementById('slowmo-speed');
    if (topSlowMoSelect) topSlowMoSelect.value = String(settings.slowMoDelayMs);

    // Atualizar materiais 3D e fundo da cena Three.js
    const theme = getActiveTheme();
    if (typeof applyThemeMaterials === 'function') {
        applyThemeMaterials(isDark);
    }
    if (state.scene) {
        state.scene.background = new THREE.Color(theme.bgHex);
    }

    // Grelha clara vs escura
    if (state.gridHelper) {
        state.gridHelper.visible = settings.showGrid && !isDark;
    }
    if (state.darkGridHelper) {
        state.darkGridHelper.visible = settings.showGrid && isDark;
    }

    updateSettingsModalUI();

    if (reRender && state.loadedCircuits.length > 0) {
        renderActiveCircuit(false);
    }
    if (applyCamera && state.loadedCircuits.length > 0) {
        fitCameraToCircuit(settings.defaultCamera === '2d');
    }

    drawTimingDiagram();

    if (state.selectedItem) {
        showInspectorFor(state.selectedItem, false);
        refreshLiveTheory();
    }
}

export function updateSettingsModalUI() {
    const activeCls = 'flex-1 py-1.5 px-2.5 rounded-sm text-xs font-semibold bg-white text-gray-900 shadow-sm inline-flex items-center justify-center gap-1.5';
    const idleCls = 'flex-1 py-1.5 px-2.5 rounded-sm text-xs font-medium text-gray-600 hover:text-gray-900 inline-flex items-center justify-center gap-1.5';

    const btnLight = document.getElementById('btn-set-theme-light');
    const btnDark = document.getElementById('btn-set-theme-dark');
    if (btnLight && btnDark) {
        btnLight.className = settings.theme === 'light' ? activeCls : idleCls;
        btnDark.className = settings.theme === 'dark' ? activeCls : idleCls;
    }

    const chkGrid = document.getElementById('set-show-grid');
    if (chkGrid) chkGrid.checked = settings.showGrid;

    const btnCmos = document.getElementById('btn-set-family-cmos');
    const btnRtl = document.getElementById('btn-set-family-rtl');
    if (btnCmos && btnRtl) {
        btnCmos.className = settings.transistorFamily === 'cmos' ? activeCls : idleCls;
        btnRtl.className = settings.transistorFamily === 'rtl' ? activeCls : idleCls;
    }

    const btn2d = document.getElementById('btn-set-cam-2d');
    const btn3d = document.getElementById('btn-set-cam-3d');
    if (btn2d && btn3d) {
        btn2d.className = settings.defaultCamera === '2d' ? activeCls : idleCls;
        btn3d.className = settings.defaultCamera === '3d' ? activeCls : idleCls;
    }

    const selSlowMo = document.getElementById('set-slowmo-speed');
    if (selSlowMo) selSlowMo.value = String(settings.slowMoDelayMs);

    const chkAutoCenter = document.getElementById('set-autocenter-sidebar');
    if (chkAutoCenter) chkAutoCenter.checked = settings.autoCenterOnSidebar;
}

export function resetSettings() {
    Object.assign(settings, DEFAULT_SETTINGS);
    saveSettings();
    applySettings({ reRender: true, applyCamera: true });
}

export function bindSettingsUI() {
    // 1. Carregar e aplicar imediatamente no arranque
    loadSettings();
    applySettings({ reRender: false, applyCamera: false });

    const modal = document.getElementById('settings-modal');
    const openModal = () => {
        updateSettingsModalUI();
        modal?.classList.remove('hidden');
    };
    const closeModal = () => modal?.classList.add('hidden');

    document.getElementById('btn-open-settings')?.addEventListener('click', openModal);
    document.getElementById('btn-close-settings')?.addEventListener('click', closeModal);
    document.getElementById('btn-settings-done')?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
        if (e.target.id === 'settings-modal') closeModal();
    });

    // Tema Claro / Escuro
    document.getElementById('btn-set-theme-light')?.addEventListener('click', () => {
        settings.theme = 'light';
        saveSettings();
        applySettings({ reRender: true });
    });
    document.getElementById('btn-set-theme-dark')?.addEventListener('click', () => {
        settings.theme = 'dark';
        saveSettings();
        applySettings({ reRender: true });
    });

    // Mostrar Grelha
    document.getElementById('set-show-grid')?.addEventListener('change', (e) => {
        settings.showGrid = !!e.target.checked;
        saveSettings();
        applySettings({ reRender: false });
    });

    // Arquitetura de Transístores (CMOS / RTL)
    document.getElementById('btn-set-family-cmos')?.addEventListener('click', () => {
        settings.transistorFamily = 'cmos';
        saveSettings();
        updateSettingsModalUI();
    });
    document.getElementById('btn-set-family-rtl')?.addEventListener('click', () => {
        // Mantém a preferência preparada; quando RTL for implementado, já fica persistida
        settings.transistorFamily = 'cmos';
        saveSettings();
        updateSettingsModalUI();
        const toast = document.getElementById('toast');
        if (toast) {
            toast.textContent = 'Arquitetura RTL (Resistência + BJT) disponível numa próxima versão.';
            toast.classList.remove('hidden');
            clearTimeout(state.toastTimer);
            state.toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
        }
    });

    // Modo de Câmara Padrão (2D / 3D)
    document.getElementById('btn-set-cam-2d')?.addEventListener('click', () => {
        settings.defaultCamera = '2d';
        saveSettings();
        applySettings({ reRender: false, applyCamera: true });
    });
    document.getElementById('btn-set-cam-3d')?.addEventListener('click', () => {
        settings.defaultCamera = '3d';
        saveSettings();
        applySettings({ reRender: false, applyCamera: true });
    });

    // Velocidade da Câmara Lenta
    document.getElementById('set-slowmo-speed')?.addEventListener('change', (e) => {
        settings.slowMoDelayMs = parseInt(e.target.value, 10) || 0;
        saveSettings();
        applySettings({ reRender: false });
    });

    // Recentrar ao abrir/fechar Painel
    document.getElementById('set-autocenter-sidebar')?.addEventListener('change', (e) => {
        settings.autoCenterOnSidebar = !!e.target.checked;
        saveSettings();
        updateSettingsModalUI();
    });

    // Repor Padrões
    document.getElementById('btn-settings-reset')?.addEventListener('click', () => {
        resetSettings();
    });
}