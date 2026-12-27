import { state } from '../state.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { renderTruthTable } from './truthTable.js';
import { startSlowMoPropagation } from './slowMo.js';

const clockConfigs = new Map(); // compId -> { running: boolean, freqHz: number, timerId: number|null }

export function getClockConfig(compId) {
    if (!clockConfigs.has(compId)) {
        clockConfigs.set(compId, {
            running: false,
            freqHz: 1,
            timerId: null
        });
    }
    return clockConfigs.get(compId);
}

export function isClockRunning(compId) {
    return getClockConfig(compId).running;
}

export function tickClockOnce(compId, onAfterTick = null) {
    if (!state.simulator) return;

    if (state.isSlowMo) {
        startSlowMoPropagation(() => state.simulator.toggleInputStep0(compId));
    } else {
        state.simulator.toggleInput(compId);
        renderActiveCircuit(false);
        recordTimingSample(false);
        renderTruthTable();
    }

    if (typeof onAfterTick === 'function') {
        onAfterTick();
    }
}

export function startClock(compId, onAfterTick = null) {
    const cfg = getClockConfig(compId);
    if (cfg.timerId) {
        clearInterval(cfg.timerId);
        cfg.timerId = null;
    }
    cfg.running = true;

    // 1 ciclo completo (LOW -> HIGH -> LOW) tem 2 transições por período:
    // intervalo por transição = 1000 / (2 * freqHz) ms
    const halfPeriodMs = Math.max(50, Math.round(500 / Math.max(0.1, cfg.freqHz)));
    cfg.timerId = setInterval(() => {
        if (!state.simulator || !state.isInteractive) {
            stopClock(compId);
            return;
        }
        tickClockOnce(compId, onAfterTick);
    }, halfPeriodMs);
}

export function stopClock(compId) {
    const cfg = getClockConfig(compId);
    cfg.running = false;
    if (cfg.timerId) {
        clearInterval(cfg.timerId);
        cfg.timerId = null;
    }
}

export function toggleClockRun(compId, onAfterTick = null) {
    const cfg = getClockConfig(compId);
    if (cfg.running) {
        stopClock(compId);
    } else {
        startClock(compId, onAfterTick);
    }
    return cfg.running;
}

export function setClockFreq(compId, freqHz, onAfterTick = null) {
    const cfg = getClockConfig(compId);
    const clamped = Math.min(10, Math.max(0.25, Number(freqHz) || 1));
    cfg.freqHz = clamped;
    if (cfg.running) {
        startClock(compId, onAfterTick);
    }
    return cfg.freqHz;
}

export function stopAllClocks() {
    clockConfigs.forEach((cfg) => {
        cfg.running = false;
        if (cfg.timerId) {
            clearInterval(cfg.timerId);
            cfg.timerId = null;
        }
    });
    clockConfigs.clear();
}