import { state } from '../state.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { renderTruthTable } from './truthTable.js';

export function updateWaveStatusUI(text = '', isDone = false) {
    const pill = document.getElementById('wave-status-pill');
    const stepBtn = document.getElementById('btn-slowmo-step');
    if (!pill || !stepBtn) return;

    const hasPending = state.simulator && state.simulator.pendingGates.size > 0;
    stepBtn.disabled = !state.isSlowMo || !hasPending;

    if (!text) {
        pill.classList.add('hidden');
        return;
    }
    pill.textContent = text;
    pill.classList.remove('hidden');
    if (isDone) {
        pill.className = 'font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded bg-gray-100 border border-gray-300 text-gray-800 whitespace-nowrap';
    } else {
        pill.className = 'font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded bg-red-50 border border-red-300 text-red-700 whitespace-nowrap';
    }
}

export function stopSlowMoPropagation(finishInstant = false) {
    if (state.slowMoTimer) {
        clearTimeout(state.slowMoTimer);
        state.slowMoTimer = null;
    }
    state.slowMoActive = false;
    if (finishInstant && state.simulator && (state.simulator.pendingGates.size > 0 || state.simulator.lastChangedGates.size > 0)) {
        state.simulator.evaluate();
        renderActiveCircuit(false);
        recordTimingSample(false);
        renderTruthTable();
    }
    updateWaveStatusUI('');
}

export function advanceSlowMoStep(fromManual = false) {
    if (!state.simulator) return;
    if (state.slowMoTimer) {
        clearTimeout(state.slowMoTimer);
        state.slowMoTimer = null;
    }

    if (state.simulator.pendingGates.size === 0) {
        state.slowMoActive = false;
        state.simulator.lastChangedGates.clear();
        renderActiveCircuit(false);
        renderTruthTable();
        updateWaveStatusUI(`Estabilizado (${state.slowMoStepCount}Δ)`, true);
        return;
    }

    state.slowMoStepCount++;
    const { changedCount, hasMore } = state.simulator.stepPropagate();
    renderActiveCircuit(false);
    recordTimingSample(false);

    const maxSteps = 24; // Safety guard against infinite ring oscillators
    if (!hasMore || state.slowMoStepCount >= maxSteps) {
        state.slowMoActive = false;
        renderTruthTable();
        const suffix = state.slowMoStepCount >= maxSteps ? ' (oscilação)' : '';
        updateWaveStatusUI(`Estabilizado em ${state.slowMoStepCount}Δ${suffix}`, true);
        // Clear red switching highlight shortly after stabilization
        state.slowMoTimer = setTimeout(() => {
            if (state.simulator && !state.slowMoActive) {
                state.simulator.lastChangedGates.clear();
                renderActiveCircuit(false);
            }
        }, Math.max(450, state.slowMoDelayMs));
        return;
    }

    updateWaveStatusUI(`Onda ${state.slowMoStepCount}Δ · ${changedCount} porta${changedCount !== 1 ? 's' : ''} a comutar...`, false);

    if (!fromManual && state.slowMoDelayMs > 0) {
        state.slowMoTimer = setTimeout(() => advanceSlowMoStep(false), state.slowMoDelayMs);
    }
}

export function startSlowMoPropagation(applyStep0Fn) {
    if (state.slowMoTimer) {
        clearTimeout(state.slowMoTimer);
        state.slowMoTimer = null;
    }
    state.slowMoStepCount = 0;
    const hasMore = applyStep0Fn();
    renderActiveCircuit(false);
    recordTimingSample(false);

    if (!hasMore) {
        state.slowMoActive = false;
        renderTruthTable();
        updateWaveStatusUI('Sem alteração nas portas (0Δ)', true);
        return;
    }

    state.slowMoActive = true;
    const pend = state.simulator.pendingGates.size;
    if (state.slowMoDelayMs === 0) {
        updateWaveStatusUI(`Passo 0Δ · ${pend} porta${pend !== 1 ? 's' : ''} pronta${pend !== 1 ? 's' : ''} (clique +1 Passo)`, false);
    } else {
        updateWaveStatusUI(`Passo 0Δ · Entrada aplicada (${pend} porta${pend !== 1 ? 's' : ''} em fila)`, false);
        state.slowMoTimer = setTimeout(() => advanceSlowMoStep(false), state.slowMoDelayMs);
    }
}

export function toggleSlowMo() {
    state.isSlowMo = !state.isSlowMo;
    const btn = document.getElementById('btn-slowmo');
    const dot = document.getElementById('slowmo-dot');
    const speedSel = document.getElementById('slowmo-speed');
    const stepBtn = document.getElementById('btn-slowmo-step');

    if (state.isSlowMo) {
        btn.className = 'interactive-on px-2.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap';
        dot.className = 'w-2 h-2 rounded-full bg-[#dc2626] inline-block';
        speedSel.classList.remove('hidden');
        stepBtn.classList.remove('hidden');
        updateWaveStatusUI('Câmara Lenta pronta · Clique numa entrada', true);
    } else {
        btn.className = 'cad-btn px-2.5 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap';
        dot.className = 'w-2 h-2 rounded-full border border-gray-500 bg-white inline-block';
        speedSel.classList.add('hidden');
        stepBtn.classList.add('hidden');
        stopSlowMoPropagation(true);
    }
}