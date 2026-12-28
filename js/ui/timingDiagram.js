import { state } from '../state.js';
import { getUITheme } from '../theme.js';

const MAX_SAMPLES = 400;       // Histórico profundo para poder deslizar para trás
const MAX_STEP = 2147483646;   // INT32_MAX - 1 (volta a 0 sem overflow visual)
const STEP_W = 54;             // Largura fixa por passo de tempo (px)

// Estado de pan/scroll horizontal do osciloscópio
let scrollX = 0;
let autoFollow = true;
let isDragging = false;
let dragStartClientX = 0;
let dragStartScrollX = 0;
let lastMaxScroll = 0;
let interactionBound = false;
let sessionGlitchPeakCount = 0;

function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

function bindTimingInteraction(canvas) {
    if (interactionBound || !canvas) return;
    interactionBound = true;

    canvas.addEventListener('pointerdown', (e) => {
        if (lastMaxScroll <= 0) return;
        isDragging = true;
        dragStartClientX = e.clientX;
        dragStartScrollX = scrollX;
        canvas.setPointerCapture?.(e.pointerId);
        canvas.style.cursor = 'grabbing';
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!isDragging) {
            canvas.style.cursor = lastMaxScroll > 0 ? 'grab' : 'default';
            return;
        }
        const dx = e.clientX - dragStartClientX;
        scrollX = clamp(dragStartScrollX - dx, 0, lastMaxScroll);
        autoFollow = scrollX >= lastMaxScroll - 2;
        drawTimingDiagram();
    });

    const endDrag = (e) => {
        if (!isDragging) return;
        isDragging = false;
        if (e && canvas.hasPointerCapture?.(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
        }
        canvas.style.cursor = lastMaxScroll > 0 ? 'grab' : 'default';
    };

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Suporte a roda do rato (ou trackpad horizontal) para deslizar o gráfico
    canvas.addEventListener('wheel', (e) => {
        if (lastMaxScroll <= 0) return;
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        scrollX = clamp(scrollX + delta, 0, lastMaxScroll);
        autoFollow = scrollX >= lastMaxScroll - 2;
        drawTimingDiagram();
    }, { passive: false });

    // Duplo clique volta imediatamente ao tempo mais recente (live)
    canvas.addEventListener('dblclick', () => {
        autoFollow = true;
        scrollX = lastMaxScroll;
        drawTimingDiagram();
    });
}

export function updateTimingDockLayout() {
    const dock = document.getElementById('timing-dock');
    const sidebar = document.getElementById('details-sidebar');
    if (!dock) return;

    const hud = document.getElementById('live-hud');
    if (!state.isInteractive) {
        dock.classList.add('hidden');
        if (hud) hud.style.bottom = '16px';
        return;
    }

    dock.classList.remove('hidden');
    const sidebarHidden = sidebar && sidebar.classList.contains('translate-x-full');
    dock.style.right = sidebarHidden ? '0px' : '320px';
    const dockH = state.timingCollapsed ? 33 : 156;
    dock.style.height = `${dockH}px`;
    if (hud) hud.style.bottom = `${dockH + 12}px`;

    if (!state.timingCollapsed) {
        requestAnimationFrame(() => drawTimingDiagram());
    }
}

export function recordTimingSample(reset = false) {
    if (!state.simulator) return;
    if (reset) {
        state.timingHistory = [];
        sessionGlitchPeakCount = 0;
        scrollX = 0;
        autoFollow = true;
    }

    const { inputs, outputs } = state.simulator.getOrderedPins();
    const allPins = [...inputs, ...outputs];
    const values = new Map();
    allPins.forEach((p) => {
        const v = p.isOutput
            ? state.simulator.getNetValue(p.net)
            : (state.simulator.inputValues.get(p.id) || 0);
        values.set(p.id, v);
    });

    const step = state.timingHistory.length === 0
        ? 0
        : (state.timingHistory[state.timingHistory.length - 1].step + 1) % (MAX_STEP + 1);

    state.timingHistory.push({ step, values });
    if (state.timingHistory.length > MAX_SAMPLES) {
        state.timingHistory.shift();
        // Se o utilizador estiver a inspecionar o passado, compensa o shift para a onda não saltar
        if (!autoFollow) {
            scrollX = Math.max(0, scrollX - STEP_W);
        }
    }

    const badge = document.getElementById('timing-step-badge');
    if (badge) badge.textContent = `t = ${step}`;
    drawTimingDiagram();
}

/**
 * Deteta Glitches (Hazards estáticos 0->1->0, 1->0->1 ou dinâmicos) nas saídas.
 */
function detectGlitches(samples, inputs, outputs) {
    const glitchMap = new Map(); // outputPinId -> Set<sampleIndex>
    let totalGlitchPulses = 0;

    if (samples.length < 3 || outputs.length === 0) {
        return { glitchMap, totalGlitchPulses };
    }

    const inputsEqual = (a, b) => {
        for (const inp of inputs) {
            if ((a.values.get(inp.id) || 0) !== (b.values.get(inp.id) || 0)) return false;
        }
        return true;
    };

    let start = 0;
    while (start < samples.length) {
        let end = start;
        while (end + 1 < samples.length && inputsEqual(samples[start], samples[end + 1])) {
            end++;
        }

        if (end - start >= 2) {
            outputs.forEach((out) => {
                const transitions = [];
                for (let i = start + 1; i <= end; i++) {
                    const prevV = samples[i - 1].values.get(out.id) || 0;
                    const currV = samples[i].values.get(out.id) || 0;
                    if (currV !== prevV) transitions.push(i);
                }

                if (transitions.length >= 2) {
                    const firstT = transitions[0];
                    const lastT = transitions[transitions.length - 1];
                    if (!glitchMap.has(out.id)) glitchMap.set(out.id, new Set());
                    const set = glitchMap.get(out.id);

                    for (let i = firstT; i < lastT; i++) {
                        set.add(i);
                    }
                    totalGlitchPulses++;
                }
            });
        }

        start = end + 1;
    }

    return { glitchMap, totalGlitchPulses };
}

export function drawTimingDiagram() {
    const canvas = document.getElementById('timing-canvas');
    const wrap = document.getElementById('timing-canvas-wrap');
    if (!canvas || !wrap || state.timingCollapsed || !state.simulator) return;

    bindTimingInteraction(canvas);

    const rect = wrap.getBoundingClientRect();
    const width = Math.max(100, Math.floor(rect.width));
    const height = Math.max(60, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = getUITheme();
    const getWaveColor = (val) => (
        val === 'E' ? theme.timingWaveErr :
        val === 'Z' ? theme.timingWaveHighZ :
        (val === 1 ? theme.timingWaveHigh : theme.timingWaveLow)
    );
    const getWaveY = (val, yHigh, yMid, yLow) => (
        val === 'Z' || val === 'E' ? yMid : (val === 1 ? yHigh : yLow)
    );

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Fundo principal do osciloscópio
    ctx.fillStyle = theme.timingBg;
    ctx.fillRect(0, 0, width, height);

    const { inputs, outputs } = state.simulator.getOrderedPins();
    const channels = [...inputs, ...outputs];
    if (channels.length === 0) {
        ctx.fillStyle = theme.timingMuted;
        ctx.font = '11px Inter, Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Sem pinos de entrada ou saída para monitorizar.', width / 2, height / 2);
        ctx.restore();
        return;
    }

    const labelColW = 68;
    const footerH = 18;
    const plotW = Math.max(40, width - labelColW);
    const plotH = Math.max(30, height - footerH);
    const rowH = plotH / channels.length;

    const samples = state.timingHistory;
    const contentW = samples.length * STEP_W;
    lastMaxScroll = Math.max(0, contentW - plotW);

    if (autoFollow) {
        scrollX = lastMaxScroll;
    } else {
        scrollX = clamp(scrollX, 0, lastMaxScroll);
    }

    if (!isDragging) {
        canvas.style.cursor = lastMaxScroll > 0 ? 'grab' : 'default';
    }

    // Detetar glitches (hazards) no histórico
    const { glitchMap, totalGlitchPulses } = detectGlitches(samples, inputs, outputs);
    const glitchBadge = document.getElementById('timing-glitch-badge');
    if (totalGlitchPulses > sessionGlitchPeakCount) {
        sessionGlitchPeakCount = totalGlitchPulses;
    }
    const sessionEl = document.getElementById('timing-session-glitches');
    if (sessionEl) {
        if (sessionGlitchPeakCount > 0) {
            sessionEl.textContent = `Nº Glitches: ${sessionGlitchPeakCount}`;
            sessionEl.classList.remove('hidden');
        } else {
            sessionEl.classList.add('hidden');
        }
    }
    if (glitchBadge) {
        if (totalGlitchPulses > 0) {
            glitchBadge.textContent = totalGlitchPulses === 1
                ? '⚠ Glitch (Hazard)'
                : `⚠ ${totalGlitchPulses} Glitches`;
            glitchBadge.classList.remove('hidden');
        } else {
            glitchBadge.classList.add('hidden');
        }
    }

    // 2. Área de gráfico com recorte (clip) para não invadir a coluna de etiquetas
    ctx.save();
    ctx.beginPath();
    ctx.rect(labelColW, 0, plotW, height);
    ctx.clip();

    const firstVisibleIdx = Math.max(0, Math.floor(scrollX / STEP_W) - 1);
    const lastVisibleIdx = Math.min(
        Math.max(samples.length, Math.ceil((scrollX + plotW) / STEP_W) + 1),
        Math.ceil((scrollX + plotW) / STEP_W) + 1
    );

    // 3. Grelha vertical e rótulos de tempo (t0, t1, ...)
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = firstVisibleIdx; i <= lastVisibleIdx; i++) {
        const x = labelColW + i * STEP_W - scrollX;

        ctx.strokeStyle = theme.timingGrid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.floor(x) + 0.5, 0);
        ctx.lineTo(Math.floor(x) + 0.5, plotH);
        ctx.stroke();

        if (i < samples.length) {
            ctx.fillStyle = theme.timingMuted;
            ctx.fillText(`t${samples[i].step}`, x + STEP_W / 2, plotH + footerH / 2);
        }
    }

    // 4. Desenhar canais na área de ondas
    channels.forEach((ch, idx) => {
        const yTop = idx * rowH;
        const yBot = yTop + rowH;
        const padY = Math.max(4, rowH * 0.22);
        const yHigh = yTop + padY;
        const yLow = yBot - padY;
        const yMid = (yHigh + yLow) / 2;
        const chGlitches = ch.isOutput ? glitchMap.get(ch.id) : null;

        if (idx > 0) {
            const isBoundary = idx === inputs.length;
            ctx.strokeStyle = isBoundary ? theme.timingDivider : theme.timingGrid;
            ctx.lineWidth = isBoundary ? 1.25 : 1;
            ctx.beginPath();
            ctx.moveTo(labelColW, Math.floor(yTop) + 0.5);
            ctx.lineTo(width, Math.floor(yTop) + 0.5);
            ctx.stroke();
        }

        // Linha de referência tracejada (nível LOW)
        ctx.save();
        ctx.strokeStyle = theme.timingRefLine;
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(labelColW, Math.floor(yLow) + 0.5);
        ctx.lineTo(width, Math.floor(yLow) + 0.5);
        ctx.stroke();
        ctx.restore();

        if (samples.length === 0) return;

        const maxDrawIdx = Math.min(samples.length - 1, lastVisibleIdx);
        for (let i = firstVisibleIdx; i <= maxDrawIdx; i++) {
            const v = samples[i].values.get(ch.id) ?? 0;
            const x0 = labelColW + i * STEP_W - scrollX;
            const x1 = x0 + STEP_W;
            const y = getWaveY(v, yHigh, yMid, yLow);
            const isGlitch = !!(chGlitches && chGlitches.has(i));
            const prevIsGlitch = !!(chGlitches && chGlitches.has(i - 1));

            if (isGlitch) {
                ctx.fillStyle = theme.timingGlitchBg;
                ctx.fillRect(x0, yTop + 1, STEP_W, rowH - 2);
            }

            if (i > 0) {
                const prevV = samples[i - 1].values.get(ch.id) ?? 0;
                if (prevV !== v) {
                    const prevY = getWaveY(prevV, yHigh, yMid, yLow);
                    ctx.strokeStyle = (isGlitch || prevIsGlitch) ? theme.timingGlitch : theme.timingWaveLow;
                    ctx.lineWidth = (isGlitch || prevIsGlitch) ? 2.2 : 1.5;
                    ctx.beginPath();
                    ctx.moveTo(x0, prevY);
                    ctx.lineTo(x0, y);
                    ctx.stroke();
                }
            }

            ctx.strokeStyle = isGlitch ? theme.timingGlitch : getWaveColor(v);
            ctx.lineWidth = isGlitch ? 2.6 : (v === 1 || v === 'E' ? 2.0 : 1.5);
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();

            if (isGlitch) {
                ctx.fillStyle = theme.timingGlitch;
                ctx.font = '700 9px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⚡', x0 + STEP_W / 2, yTop + rowH / 2);
            }
        }
    });

    // Barra de scroll subtil no fundo quando o histórico ultrapassa a largura visível
    if (lastMaxScroll > 0) {
        const trackPad = 6;
        const trackW = Math.max(20, plotW - trackPad * 2);
        const thumbW = Math.max(28, (plotW / contentW) * trackW);
        const thumbX = labelColW + trackPad + (scrollX / lastMaxScroll) * (trackW - thumbW);
        const thumbY = height - 4;

        ctx.fillStyle = theme.timingDivider;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(thumbX, thumbY, thumbW, 3, 2) : ctx.fillRect(thumbX, thumbY, thumbW, 3);
        ctx.fill();
    }

    ctx.restore(); // fim do clip da área de gráfico

    // 5. Coluna esquerda de etiquetas (I0, I1, O0...) desenhada por cima
    ctx.fillStyle = theme.timingLabelBg;
    ctx.fillRect(0, 0, labelColW, height);

    ctx.strokeStyle = theme.timingDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(labelColW + 0.5, 0);
    ctx.lineTo(labelColW + 0.5, height);
    ctx.stroke();

    const lastSample = samples.length > 0 ? samples[samples.length - 1] : null;
    channels.forEach((ch, idx) => {
        const yTop = idx * rowH;
        if (idx > 0) {
            const isBoundary = idx === inputs.length;
            ctx.strokeStyle = isBoundary ? theme.timingDivider : theme.timingGrid;
            ctx.lineWidth = isBoundary ? 1.25 : 1;
            ctx.beginPath();
            ctx.moveTo(0, Math.floor(yTop) + 0.5);
            ctx.lineTo(labelColW, Math.floor(yTop) + 0.5);
            ctx.stroke();
        }

        const currVal = lastSample ? (lastSample.values.get(ch.id) || 0) : 0;

        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ch.isOutput ? theme.timingText : theme.timingMuted;
        const shortLabel = (ch.label || '').slice(0, 5);
        ctx.fillText(shortLabel, 8, yTop + rowH / 2);

        ctx.textAlign = 'right';
        ctx.fillStyle = currVal === 0 ? theme.timingMuted : getWaveColor(currVal);
        ctx.fillText(String(currVal), labelColW - 8, yTop + rowH / 2);
    });

    ctx.restore();
}