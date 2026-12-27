import { state } from '../state.js';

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

    const MAX_STEP = 9999; // INT32_MAX - 1 (ou usa 9999 para etiquetas sempre curtas)
    const step = state.timingHistory.length === 0
        ? 0
        : (state.timingHistory[state.timingHistory.length - 1].step + 1) % (MAX_STEP + 1);

    state.timingHistory.push({ step, values });
    if (state.timingHistory.length > 28) state.timingHistory.shift();

    const badge = document.getElementById('timing-step-badge');
    if (badge) badge.textContent = `t = ${step}`;
    drawTimingDiagram();
}

export function drawTimingDiagram() {
    const canvas = document.getElementById('timing-canvas');
    const wrap = document.getElementById('timing-canvas-wrap');
    if (!canvas || !wrap || state.timingCollapsed || !state.simulator) return;

    const rect = wrap.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const { inputs, outputs } = state.simulator.getOrderedPins();
    const channels = [...inputs, ...outputs];

    if (channels.length === 0) {
        ctx.fillStyle = '#6b7280';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Sem entradas ou saídas para monitorizar.', 16, rect.height / 2);
        return;
    }

    const labelW = 68;
    const padRight = 14;
    const padTop = 8;
    const padBot = 18;
    const plotW = Math.max(40, rect.width - labelW - padRight);
    const plotH = Math.max(20, rect.height - padTop - padBot);
    const rowH = plotH / channels.length;

    // Left label background
    ctx.fillStyle = '#f9fafb';
    ctx.fillRect(0, 0, labelW, rect.height);
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(labelW, 0);
    ctx.lineTo(labelW, rect.height);
    ctx.stroke();

    const nSamples = Math.max(1, state.timingHistory.length);
    const visibleSlots = Math.max(10, nSamples);
    const stepW = plotW / visibleSlots;

    // Vertical time grid lines + time labels
    ctx.font = '9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < visibleSlots; i++) {
        const x = labelW + i * stepW;
        ctx.strokeStyle = '#f3f4f6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, rect.height - padBot);
        ctx.stroke();

        if (i < state.timingHistory.length) {
            ctx.fillStyle = '#9ca3af';
            ctx.fillText(`t${state.timingHistory[i].step}`, x + stepW / 2, rect.height - padBot + 4);
        }
    }

    // Draw each signal channel
    channels.forEach((ch, idx) => {
        const yTop = padTop + idx * rowH;
        const yMid = yTop + rowH / 2;
        const amp = Math.min(rowH * 0.32, 11);
        const yHigh = yMid - amp;
        const yLow = yMid + amp;

        // Subtle separator line between inputs and outputs
        if (idx === inputs.length && inputs.length > 0) {
            ctx.strokeStyle = '#d1d5db';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, yTop);
            ctx.lineTo(rect.width, yTop);
            ctx.stroke();
        }

        // Channel label
        const lastVal = state.timingHistory.length > 0 ? (state.timingHistory[state.timingHistory.length - 1].values.get(ch.id) || 0) : 0;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ch.isOutput ? '#111827' : '#4b5563';
        ctx.fillText(ch.label.slice(0, 5), 10, yMid);

        // Current value badge next to label
        ctx.textAlign = 'right';
        ctx.fillStyle = lastVal ? '#dc2626' : '#6b7280';
        ctx.fillText(String(lastVal), labelW - 8, yMid);

        // Dashed 0-level reference line
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(labelW, yLow);
        ctx.lineTo(rect.width - padRight, yLow);
        ctx.stroke();
        ctx.restore();

        // Square waveform segments
        for (let i = 0; i < state.timingHistory.length; i++) {
            const val = state.timingHistory[i].values.get(ch.id) || 0;
            const x0 = labelW + i * stepW;
            const x1 = x0 + stepW;
            const y = val ? yHigh : yLow;

            // Vertical edge on transition from previous sample
            if (i > 0) {
                const prevVal = state.timingHistory[i - 1].values.get(ch.id) || 0;
                if (prevVal !== val) {
                    ctx.strokeStyle = '#9ca3af';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(x0, prevVal ? yHigh : yLow);
                    ctx.lineTo(x0, y);
                    ctx.stroke();
                }
            }

            // Horizontal level segment
            ctx.strokeStyle = val ? '#dc2626' : '#1f2937';
            ctx.lineWidth = val ? 2.1 : 1.7;
            ctx.beginPath();
            ctx.moveTo(x0, y);
            ctx.lineTo(x1, y);
            ctx.stroke();
        }
    });
}

export function updateTimingDockLayout() {
    const dock = document.getElementById('timing-dock');
    const sidebar = document.getElementById('details-sidebar');
    const toast = document.getElementById('toast');
    if (!dock || !sidebar) return;

    if (!state.isInteractive) {
        dock.classList.add('hidden');
        if (toast) toast.style.bottom = '16px';
        return;
    }

    dock.classList.remove('hidden');
    const sidebarHidden = sidebar.classList.contains('translate-x-full');
    dock.style.right = sidebarHidden ? '0px' : '320px';
    dock.style.height = state.timingCollapsed ? '32px' : '156px';

    if (toast) {
        toast.style.bottom = state.timingCollapsed ? '44px' : '168px';
    }
    setTimeout(drawTimingDiagram, 210);
}