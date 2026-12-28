import { state } from '../state.js';
import { PRESETS } from '../data/presets.js';
import { parseLogisimXML } from '../core/parser.js';
import { normalizeLibFilename, resolveCircuitSubcircuits } from '../core/gateMetadata.js';
import { CircuitSimulator } from '../core/simulator.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { fitCameraToCircuit } from '../render/scene.js';
import { setSidebarTab } from './inspector.js';
import { openTheoryModal, closeTheoryModal, bindTheoryModalUI } from './theoryModal.js';
import { renderTruthTable } from './truthTable.js';
import { recordTimingSample, updateTimingDockLayout } from './timingDiagram.js';
import { stopSlowMoPropagation, advanceSlowMoStep, toggleSlowMo } from './slowMo.js';
import { stopAllClocks, toggleClockRun } from './clockManager.js';
import { bindKeybindsSettingsUI, matchesKeybind, isCapturingKeybind } from './keybinds.js';
import { exportState, updateExportModalUI, openExportModal, executeExport } from './exportModal.js';
import { openKarnaughModal, closeKarnaughModal } from './karnaughModal.js';
import { settings, bindSettingsUI, saveSettings } from './settings.js';

export function showCircuitStatusBanner(title, msg) {
    const banner = document.getElementById('circuit-status-banner');
    const titleEl = document.getElementById('circuit-status-title');
    const msgEl = document.getElementById('circuit-status-msg');
    if (!banner || !titleEl || !msgEl) return;
    titleEl.textContent = title;
    msgEl.textContent = msg;
    banner.classList.remove('hidden');
}

export function hideCircuitStatusBanner() {
    document.getElementById('circuit-status-banner')?.classList.add('hidden');
}

export function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}

export function loadXMLString(xmlText, sourceName = '') {
    try {
        stopAllClocks();
        stopSlowMoPropagation(false);
        const circuits = parseLogisimXML(xmlText, state.externalLibraries);
        state.loadedCircuits = circuits;
        if (sourceName) {
            state.externalLibraries.set(normalizeLibFilename(sourceName), { fileName: sourceName, circuits });
        }
        state.activeCircuitIndex = 0;
        state.selectedItem = null;

        const wrapper = document.getElementById('circuit-select-wrapper');
        const select = document.getElementById('circuit-select');
        select.innerHTML = '';
        circuits.forEach((c, idx) => {
            const opt = document.createElement('option');
            opt.value = idx;
            opt.textContent = c.name;
            select.appendChild(opt);
        });
        if (circuits.length > 1) {
            wrapper.classList.remove('hidden');
            wrapper.classList.add('flex');
        } else {
            wrapper.classList.add('hidden');
            wrapper.classList.remove('flex');
        }

        state.simulator = new CircuitSimulator(state.loadedCircuits[state.activeCircuitIndex]);
        renderActiveCircuit(true);
        recordTimingSample(true);
        renderTruthTable();
        // Avisar se existirem bibliotecas externas em falta
        const missingLibs = new Set();
        circuits.forEach((c) => {
            (c.comps || []).forEach((comp) => {
                if (comp.externalLibFile && !state.externalLibraries.has(normalizeLibFilename(comp.externalLibFile))) {
                    missingLibs.add(comp.externalLibFile);
                }
            });
        });
        const activeCirc = state.loadedCircuits[state.activeCircuitIndex];
        const hasPins = activeCirc && (activeCirc.comps || []).some(c => c.name === 'Pin' || c.name === 'Clock');
        const hasComps = activeCirc && (activeCirc.comps || []).length > 0;

        if (missingLibs.size > 0) {
            const listStr = Array.from(missingLibs).join(', ');
            showCircuitStatusBanner(
                'Sub-circuito de biblioteca externa em falta',
                `Este ficheiro referencia "${listStr}". Carrega ou arrasta ambos os ficheiros .circ em conjunto para expandir todos os blocos.`
            );
            showToast(`Biblioteca externa em falta: "${listStr}".`);
        } else if (!hasComps) {
            showCircuitStatusBanner(
                'Circuito vazio',
                'Este circuito não contém componentes nem fios. Verifica se selecionaste o circuito principal no Logisim.'
            );
        } else if (!hasPins) {
            showCircuitStatusBanner(
                'Sem pinos de entrada ou saída',
                'Adiciona pinos (Input/Output) no Logisim para ativar a simulação interativa, a Tabela de Verdade e o Osciloscópio.'
            );
        } else {
            hideCircuitStatusBanner();
        }

        if (missingLibs.size === 0 && sourceName) {
            showToast(`Ficheiro "${sourceName}" carregado.`);
        }
    } catch (err) {
        console.error(err);
        const msg = err.message || 'O ficheiro selecionado não é um XML .circ válido do Logisim.';
        showCircuitStatusBanner('Erro ao carregar ficheiro .circ', msg);
        showToast(msg);
    }
}

function readFileAsTextSmart(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target.result || '';
            if (text.includes('\uFFFD')) {
                const fallbackReader = new FileReader();
                fallbackReader.onload = (ev) => resolve(ev.target.result || '');
                fallbackReader.onerror = reject;
                fallbackReader.readAsText(file, 'ISO-8859-1');
            } else {
                resolve(text);
            }
        };
        reader.onerror = reject;
        reader.readAsText(file, 'UTF-8');
    });
}

export function handleFile(file) {
    if (!file) return;
    handleFiles([file]);
}

export async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => /\.(circ|xml)$/i.test(f.name));
    if (files.length === 0) {
        showToast('Apenas ficheiros .circ (Logisim) são suportados.');
        return;
    }

    if (files.length === 1) {
        const text = await readFileAsTextSmart(files[0]);
        loadXMLString(text, files[0].name);
        return;
    }

    // Múltiplos ficheiros .circ carregados em conjunto: registar todos como bibliotecas externas
    try {
        const parsedEntries = [];
        for (const f of files) {
            const text = await readFileAsTextSmart(f);
            const circuits = parseLogisimXML(text, state.externalLibraries);
            const norm = normalizeLibFilename(f.name);
            const entry = { fileName: f.name, norm, text, circuits };
            state.externalLibraries.set(norm, { fileName: f.name, circuits });
            parsedEntries.push(entry);
        }

        // Identificar qual é o ficheiro principal (o que referencia outro dos ficheiros carregados)
        const loadedNorms = new Set(parsedEntries.map(e => e.norm));
        let mainEntry = parsedEntries.find((entry) =>
            entry.circuits.some((c) =>
                Object.values(c.externalLibs || {}).some(libFile => loadedNorms.has(normalizeLibFilename(libFile)))
            )
        ) || parsedEntries[0];

        // Re-resolver sub-circuitos agora que todas as bibliotecas estão em memória
        parsedEntries.forEach((e) => resolveCircuitSubcircuits(e.circuits, state.externalLibraries));
        loadXMLString(mainEntry.text, mainEntry.fileName);
        showToast(`Carregado "${mainEntry.fileName}" com ${files.length - 1} biblioteca(s) externa(s).`);
    } catch (err) {
        console.error(err);
        showToast(err.message || 'Erro ao carregar os ficheiros .circ.');
    }
}

export function setViewMode(mode) {
    state.currentViewMode = mode;
    const activeCls = 'px-2.5 py-1 rounded-sm text-xs font-medium bg-white text-gray-900 shadow-sm';
    const idleCls = 'px-2.5 py-1 rounded-sm text-xs font-medium text-gray-600 hover:text-gray-900';

    document.getElementById('btn-view-simple').className = mode === 'simple' ? activeCls : idleCls;
    document.getElementById('btn-view-detailed').className = mode === 'detailed' ? activeCls : idleCls;
    document.getElementById('btn-view-complete').className = (mode === 'complete' ? activeCls : idleCls) + ' inline-flex items-center gap-1.5';

    const subModeWrap = document.getElementById('complete-submode-wrapper');
    if (mode === 'complete') {
        subModeWrap.classList.remove('hidden');
        subModeWrap.classList.add('inline-flex');
    } else {
        subModeWrap.classList.add('hidden');
        subModeWrap.classList.remove('inline-flex');
    }

    renderActiveCircuit(false);
}

export function setCompleteSubMode(subMode) {
    state.completeSubMode = subMode;
    const activeCls = 'px-2 py-1 rounded-sm text-[11px] font-medium bg-white text-gray-900 shadow-sm';
    const idleCls = 'px-2 py-1 rounded-sm text-[11px] font-medium text-gray-600 hover:text-gray-900';
    document.getElementById('btn-complete-cmos').className = subMode === 'cmos' ? activeCls : idleCls;
    document.getElementById('btn-complete-gates').className = subMode === 'gates' ? activeCls : idleCls;
    if (state.currentViewMode === 'complete') renderActiveCircuit(false);
}

export function toggleInteractiveMode() {
    state.isInteractive = !state.isInteractive;
    const btn = document.getElementById('btn-interactive');
    const dot = document.getElementById('interactive-dot');
    const lbl = document.getElementById('interactive-label');
    const hint = document.getElementById('interactive-hint');
    const slowMoControls = document.getElementById('slowmo-controls');

    if (state.isInteractive) {
        btn.className = 'interactive-on px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap';
        dot.className = 'w-2.5 h-2.5 rounded-full bg-[#dc2626] inline-block';
        lbl.textContent = 'Modo Interativo: Ligado';
        hint.classList.remove('hidden');
        slowMoControls.classList.remove('hidden');
        slowMoControls.classList.add('inline-flex');
    } else {
        btn.className = 'cad-btn px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap';
        dot.className = 'w-2.5 h-2.5 rounded-full border border-gray-500 bg-white inline-block';
        lbl.textContent = 'Modo Interativo: Desligado';
        hint.classList.add('hidden');
        slowMoControls.classList.add('hidden');
        slowMoControls.classList.remove('inline-flex');
        stopAllClocks();
        if (state.isSlowMo) toggleSlowMo();
    }
    updateTimingDockLayout();
    renderActiveCircuit(false);
}

export function bindUI() {
    document.getElementById('file-input').addEventListener('change', (e) => {
        if (e.target.files.length > 0) handleFiles(e.target.files);
        e.target.value = '';
    });

    const dropOverlay = document.getElementById('drop-overlay');
    const isExternalFileDrag = (e) =>
        e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    window.addEventListener('dragover', (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dropOverlay.classList.remove('hidden');
        dropOverlay.classList.add('flex');
    });
    window.addEventListener('dragleave', (e) => {
        if (e.relatedTarget === null) {
            dropOverlay.classList.add('hidden');
            dropOverlay.classList.remove('flex');
        }
    });
    window.addEventListener('drop', (e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dropOverlay.classList.add('hidden');
        dropOverlay.classList.remove('flex');
        if (e.dataTransfer.files.length > 0) {
            handleFiles(e.dataTransfer.files);
        }
    });

    document.getElementById('preset-select').addEventListener('change', (e) => {
        if (PRESETS[e.target.value]) loadXMLString(PRESETS[e.target.value]);
    });

    document.getElementById('circuit-select').addEventListener('change', (e) => {
        stopAllClocks();
        stopSlowMoPropagation(false);
        state.activeCircuitIndex = parseInt(e.target.value, 10) || 0;
        state.simulator = new CircuitSimulator(state.loadedCircuits[state.activeCircuitIndex]);
        renderActiveCircuit(true);
        recordTimingSample(true);
        renderTruthTable();
    });

    document.getElementById('btn-slowmo').addEventListener('click', toggleSlowMo);
    document.getElementById('slowmo-speed').addEventListener('change', (e) => {
        state.slowMoDelayMs = parseInt(e.target.value, 10);
        settings.slowMoDelayMs = state.slowMoDelayMs;
        saveSettings();
        if (state.slowMoActive && state.slowMoDelayMs > 0 && !state.slowMoTimer) {
            state.slowMoTimer = setTimeout(() => advanceSlowMoStep(false), state.slowMoDelayMs);
        }
    });
    document.getElementById('btn-slowmo-step').addEventListener('click', () => {
        advanceSlowMoStep(true);
    });

    document.getElementById('btn-timing-clear').addEventListener('click', () => {
        recordTimingSample(true);
    });

    document.getElementById('btn-timing-toggle').addEventListener('click', () => {
        state.timingCollapsed = !state.timingCollapsed;
        document.getElementById('btn-timing-toggle').textContent = state.timingCollapsed ? 'Expandir' : 'Minimizar';
        document.getElementById('timing-canvas-wrap').classList.toggle('hidden', state.timingCollapsed);
        updateTimingDockLayout();
    });

    document.getElementById('btn-view-simple').addEventListener('click', () => setViewMode('simple'));
    document.getElementById('btn-view-detailed').addEventListener('click', () => setViewMode('detailed'));
    document.getElementById('btn-view-complete').addEventListener('click', () => setViewMode('complete'));
    document.getElementById('btn-complete-cmos').addEventListener('click', () => setCompleteSubMode('cmos'));
    document.getElementById('btn-complete-gates').addEventListener('click', () => setCompleteSubMode('gates'));
    document.getElementById('btn-interactive').addEventListener('click', toggleInteractiveMode);

    document.getElementById('btn-cam-2d').addEventListener('click', () => fitCameraToCircuit(true));
    document.getElementById('btn-cam-3d').addEventListener('click', () => fitCameraToCircuit(false));
    document.getElementById('btn-cam-center').addEventListener('click', () => fitCameraToCircuit(state.camera ? state.camera.isOrthographicCamera : (settings.defaultCamera === '2d')));

    document.getElementById('tab-btn-system').addEventListener('click', () => setSidebarTab('system'));
    document.getElementById('tab-btn-inspector').addEventListener('click', () => setSidebarTab('inspector'));

    const sidebar = document.getElementById('details-sidebar');
    const toggleBtn = document.getElementById('btn-toggle-sidebar');
    const toggleSidebar = () => {
        const isHidden = sidebar.classList.toggle('translate-x-full');
        toggleBtn.className = isHidden
            ? 'cad-btn px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap'
            : 'cad-btn-active px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap';
        updateTimingDockLayout();
        if (settings.autoCenterOnSidebar) {
            setTimeout(() => {
                fitCameraToCircuit(state.camera ? state.camera.isOrthographicCamera : true);
            }, 300);
        }
    };
    toggleBtn.addEventListener('click', toggleSidebar);
    document.getElementById('btn-close-sidebar').addEventListener('click', toggleSidebar);

    bindSettingsUI();
    bindKeybindsSettingsUI();

    // Theory Center Modal events (3 tabs + interactive transistor animations)
    bindTheoryModalUI();
    document.getElementById('timing-glitch-badge')?.addEventListener('click', () => openTheoryModal('glitches'));
    document.getElementById('btn-close-status-banner')?.addEventListener('click', hideCircuitStatusBanner);
    document.getElementById('btn-insp-open-guide')?.addEventListener('click', () => openTheoryModal(state.currentGuideTopic));

    // Export Modal events
    document.getElementById('btn-open-export').addEventListener('click', openExportModal);
    const closeExport = () => document.getElementById('export-modal').classList.add('hidden');
    document.getElementById('btn-close-export').addEventListener('click', closeExport);
    document.getElementById('btn-export-cancel').addEventListener('click', closeExport);
    document.getElementById('export-modal').addEventListener('click', (e) => {
        if (e.target.id === 'export-modal') closeExport();
    });
    document.getElementById('btn-exp-fmt-png').addEventListener('click', () => {
        exportState.format = 'png';
        updateExportModalUI();
    });
    document.getElementById('btn-exp-fmt-svg').addEventListener('click', () => {
        exportState.format = 'svg';
        updateExportModalUI();
    });
    document.getElementById('btn-exp-bg-solid').addEventListener('click', () => {
        exportState.withBg = true;
        updateExportModalUI();
    });
    document.getElementById('btn-exp-bg-transparent').addEventListener('click', () => {
        exportState.withBg = false;
        updateExportModalUI();
    });
    document.getElementById('btn-exp-theme-white').addEventListener('click', () => {
        exportState.theme = 'white';
        updateExportModalUI();
    });
    document.getElementById('btn-exp-theme-black').addEventListener('click', () => {
        exportState.theme = 'black';
        updateExportModalUI();
    });
    document.getElementById('export-scale-select').addEventListener('change', (e) => {
        exportState.scale = parseInt(e.target.value, 10) || 2;
        updateExportModalUI();
    });
    document.getElementById('export-grid-check').addEventListener('change', (e) => {
        exportState.showGrid = e.target.checked;
        updateExportModalUI();
    });
    document.getElementById('btn-export-confirm').addEventListener('click', executeExport);

    // Karnaugh Map & Boolean Expression Modal events
    document.getElementById('btn-open-kmap')?.addEventListener('click', openKarnaughModal);
    document.getElementById('btn-close-kmap')?.addEventListener('click', closeKarnaughModal);
    document.getElementById('btn-kmap-done')?.addEventListener('click', closeKarnaughModal);
    document.getElementById('kmap-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'kmap-modal') closeKarnaughModal();
    });


    // Atalhos de teclado globais personalizáveis (ignorados ao escrever em inputs/selects)
    window.addEventListener('keydown', (e) => {
        if (isCapturingKeybind()) return;

        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
            if (e.key === 'Escape') e.target.blur();
            return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        // Escape fecha qualquer modal aberto
        if (e.key === 'Escape') {
            closeTheoryModal();
            ['settings-modal', 'export-modal', 'kmap-modal'].forEach((id) => {
                document.getElementById(id)?.classList.add('hidden');
            });
            return;
        }

        // Se algum modal estiver aberto, não disparar atalhos do canvas
        const anyModalOpen = ['settings-modal', 'export-modal', 'physics-modal', 'kmap-modal'].some((id) => {
            const el = document.getElementById(id);
            return el && !el.classList.contains('hidden');
        });
        if (anyModalOpen) return;

        if (matchesKeybind(e, 'viewSimple')) {
            setViewMode('simple');
        } else if (matchesKeybind(e, 'viewDetailed')) {
            setViewMode('detailed');
        } else if (matchesKeybind(e, 'viewComplete')) {
            setViewMode('complete');
        } else if (matchesKeybind(e, 'centerCamera')) {
            fitCameraToCircuit(state.camera ? state.camera.isOrthographicCamera : (settings.defaultCamera === '2d'));
        } else if (matchesKeybind(e, 'toggleCameraMode')) {
            const currently2D = state.camera ? state.camera.isOrthographicCamera : true;
            fitCameraToCircuit(!currently2D);
        } else if (matchesKeybind(e, 'toggleInteractive')) {
            toggleInteractiveMode();
        } else if (matchesKeybind(e, 'toggleSlowMo') && state.isInteractive) {
            toggleSlowMo();
        } else if (matchesKeybind(e, 'toggleSidebar')) {
            toggleSidebar();
        } else if (matchesKeybind(e, 'openExport')) {
            openExportModal();
        } else if (matchesKeybind(e, 'toggleGrid')) {
            const gridChk = document.getElementById('set-show-grid');
            if (gridChk) {
                gridChk.checked = !gridChk.checked;
                gridChk.dispatchEvent(new Event('change'));
            }
        } else if (matchesKeybind(e, 'actionSpace')) {
            // Prioridade 1: Se um Clock estiver selecionado, alterna Play / Pause
            if (state.selectedItem && state.selectedItem.kind === 'clock' && state.selectedItem.comp) {
                e.preventDefault();
                if (!state.isInteractive) toggleInteractiveMode();
                const nowRunning = toggleClockRun(state.selectedItem.comp.id);
                renderActiveCircuit(false);
                const playBtn = document.getElementById('btn-clk-play');
                if (playBtn) {
                    playBtn.textContent = nowRunning ? '⏸ Pausar' : '▶ Iniciar';
                    playBtn.className = `flex-1 ${nowRunning ? 'interactive-on' : 'cad-btn-active'} py-1.5 px-3 rounded text-xs font-semibold`;
                }
            } else if (state.isInteractive && state.isSlowMo) {
                // Prioridade 2: Avançar +1 passo na Câmara Lenta
                e.preventDefault();
                advanceSlowMoStep(true);
            }
        }
    });
}