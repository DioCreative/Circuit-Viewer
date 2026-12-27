import { state } from '../state.js';
import { getActiveTheme } from '../theme.js';

const MAX_SAMPLES = 28;
const MAX_STEP = 2147483646; // INT32_MAX - 1 (volta a 0 sem overflow visual)

export function updateTimingDockLayout() {
    const dock = document.getElementById('timing-dock');
    const sidebar = document.getElementById('details-sidebar');
    if (!dock) return;

    if (!state.isInteractive) {
        dock.classList.add('hidden');
        return;
    }

    dock.classList.remove('hidden');
    const sidebarHidden = sidebar && sidebar.classList.contains('translate-x-full');
    dock.style.right = sidebarHidden ? '0px' : '320px';
    dock.style.height = state.timingCollapsed ? '33px' : '156px';

    if (!state.timingCollapsed) {
        requestAnimationFrame(() => drawTimingDiagram());
    }
}

export function recordTimingSample(reset = false) {
    if (!state.simulator) return;
    if (reset) state.timingHistory = [];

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
    if (state.timingHistory.length > MAX_SAMPLES) state.timingHistory.shift();

    const badge = document.getElementById('timing-step-badge');
    if (badge) badge.textContent = `t = ${step}`;
    drawTimingDiagram();
}

/**
 * Deteta Glitches (Hazards estáticos 0->1->0, 1->0->1 ou dinâmicos) nas saídas.
 * Um glitch ocorre quando, durante uma única onda de propagação (entradas constantes
 * em Câmara Lenta), uma saída muda de estado e volta atrás (2 ou mais transições)
 * antes de estabilizar.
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

    // Agrupar amostras consecutivas onde as entradas se mantiveram constantes (mesma onda Δ)
    let start = 0;
    while (start < samples.length) {
        let end = start;
        while (end + 1 < samples.length && inputsEqual(samples[start], samples[end + 1])) {
            end++;
        }

        // Precisamos de pelo menos 3 amostras na mesma onda (ex: estado inicial -> pico -> retorno)
        if (end - start >= 2) {
            outputs.forEach((out) => {
                const transitions = [];
                for (let i = start + 1; i <= end; i++) {
                    const prevV = samples[i - 1].values.get(out.id) || 0;
                    const currV = samples[i].values.get(out.id) || 0;
                    if (currV !== prevV) transitions.push(i);
                }

                // Se houve 2+ transições na saída sem nenhuma entrada mudar -> Glitch / Hazard!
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

    const theme = getActiveTheme();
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

    // 2. Fundo da coluna esquerda de etiquetas (I0, I1, O0...)
    ctx.fillStyle = theme.timingLabelBg;
    ctx.fillRect(0, 0, labelColW, height);

    // Linha divisória vertical entre etiquetas e área de ondas
    ctx.strokeStyle = theme.timingDivider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(labelColW + 0.5, 0);
    ctx.lineTo(labelColW + 0.5, height);
    ctx.stroke();

    const samples = state.timingHistory;
    const visibleSlots = Math.max(10, Math.min(MAX_SAMPLES, Math.floor(plotW / 54)));
    const stepW = plotW / visibleSlots;

    // Detetar glitches (hazards) nas amostras visíveis
    const { glitchMap, totalGlitchPulses } = detectGlitches(samples, inputs, outputs);
    const glitchBadge = document.getElementById('timing-glitch-badge');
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

    // 3. Grelha vertical e rótulos de tempo (t0, t1, ...)
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < visibleSlots; i++) {
        const x = labelColW + i * stepW;

        ctx.strokeStyle = theme.timingGrid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.floor(x) + 0.5, 0);
        ctx.lineTo(Math.floor(x) + 0.5, plotH);
        ctx.stroke();

        if (i < samples.length) {
            ctx.fillStyle = theme.timingMuted;
            ctx.fillText(`t${samples[i].step}`, x + stepW / 2, plotH + footerH / 2);
        }
    }

    // 4. Desenhar cada canal (etiqueta + linha divisória + onda quadrada + destaque de glitches)
    channels.forEach((ch, idx) => {
        const yTop = idx * rowH;
        const yBot = yTop + rowH;
        const padY = Math.max(4, rowH * 0.22);
        const yHigh = yTop + padY;
        const yLow = yBot - padY;
        const chGlitches = ch.isOutput ? glitchMap.get(ch.id) : null;

        // Separador horizontal entre canais (mais forte entre entradas e saídas)
        if (idx > 0) {
            const isBoundary = idx === inputs.length;
            ctx.strokeStyle = isBoundary ? theme.timingDivider : theme.timingGrid;
            ctx.lineWidth = isBoundary ? 1.25 : 1;
            ctx.beginPath();
            ctx.moveTo(0, Math.floor(yTop) + 0.5);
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

        // Etiqueta do pino e valor atual na coluna esquerda
        const lastSample = samples.length > 0 ? samples[samples.length - 1] : null;
        const currVal = lastSample ? (lastSample.values.get(ch.id) || 0) : 0;

        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ch.isOutput ? theme.timingText : theme.timingMuted;
        const shortLabel = (ch.label || '').slice(0, 5);
        ctx.fillText(shortLabel, 8, yTop + rowH / 2);

        ctx.textAlign = 'right';
        ctx.fillStyle = currVal ? theme.timingWaveHigh : theme.timingMuted;
        ctx.fillText(String(currVal), labelColW - 8, yTop + rowH / 2);

        // Traçado da onda digital
        if (samples.length === 0) return;

        for (let i = 0; i < samples.length && i < visibleSlots; i++) {
            const v = samples[i].values.get(ch.id) || 0;
            const x0 = labelColW + i * stepW;
            const x1 = x0 + stepW;
            const y = v ? yHigh : yLow;
            const isGlitch = !!(chGlitches && chGlitches.has(i));
            const prevIsGlitch = !!(chGlitches && chGlitches.has(i - 1));

            // Fundo amarelo translúcido se esta amostra for um Glitch (Hazard)
            if (isGlitch) {
                ctx.fillStyle = theme.timingGlitchBg;
                ctx.fillRect(x0, yTop + 1, stepW, rowH - 2);
            }

            // Transição vertical entre amostra anterior e atual
            if (i > 0) {
                const prevV = samples[i - 1].values.get(ch.id) || 0;
                if (prevV !== v) {
                    const prevY = prevV ? yHigh : yLow;
                    ctx.strokeStyle = (isGlitch || prevIsGlitch) ? theme.timingGlitch : theme.timingWaveLow;
                    ctx.lineWidth = (isGlitch || prevIsGlitch) ? 2.2 : 1.5;
                    ctx.beginPath();
                    ctx.moveTo(x0, prevY);
                    ctx.lineTo(x0, y);
                    ctx.stroke();
                }
            }

            // Segmento horizontal da amostra
            ctx.strokeStyle = isGlitch
                ? theme.timingGlitch
                : (v ? theme.timingWaveHigh : theme.timingWaveLow);
            ctx.lineWidth = isGlitch ? 2.6 : (v ? 2.0 : 1.5);
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();

            // Pequeno indicador ⚡ no centro do pulso de glitch
            if (isGlitch) {
                ctx.fillStyle = theme.timingGlitch;
                ctx.font = '700 9px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⚡', x0 + stepW / 2, yTop + rowH / 2);
            }
        }
    });

    ctx.restore();
}