import { state } from '../state.js';
import { TRANSISTOR_ANIM_STAGES } from '../data/theoryContent.js';

let activeRafId = null;

export function stopTransistorAnimation() {
    if (activeRafId !== null) {
        cancelAnimationFrame(activeRafId);
        activeRafId = null;
    }
}

/**
 * Monta a animação interativa (loop estilo GIF + controlo por slides) dentro de um contentor DOM.
 * @param {HTMLElement} container
 * @param {'nmos'|'pmos'} type
 */
export function mountTransistorAnimation(container, type = 'nmos') {
    stopTransistorAnimation();
    if (!container) return;

    const isNMOS = type === 'nmos';
    const stages = isNMOS ? TRANSISTOR_ANIM_STAGES.nmos : TRANSISTOR_ANIM_STAGES.pmos;
    const STAGE_DURATION_MS = 3400;

    let stageIdx = 0;
    let isPlaying = true;
    let stageElapsed = 0;
    let lastTimestamp = performance.now();

    container.innerHTML = `
        <div class="border border-gray-200 rounded-lg overflow-hidden bg-gray-50">
            <!-- Header bar -->
            <div class="px-3.5 py-2 border-b border-gray-200 bg-white flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full ${isNMOS ? 'bg-sky-500' : 'bg-red-500'} animate-pulse"></span>
                    <span class="text-[11px] font-semibold uppercase tracking-wider text-gray-700">
                        Animação Física · ${isNMOS ? 'NMOS (Canal N · Eletrões e⁻)' : 'PMOS (Canal P · Lacunas h⁺)'}
                    </span>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" data-anim="prev" class="cad-btn px-2 py-0.5 rounded text-[11px] font-medium" title="Slide anterior">◀</button>
                    <button type="button" data-anim="play" class="cad-btn-active px-2.5 py-0.5 rounded text-[11px] font-semibold min-w-[72px]">⏸ Pausa</button>
                    <button type="button" data-anim="next" class="cad-btn px-2 py-0.5 rounded text-[11px] font-medium" title="Próximo slide">▶</button>
                </div>
            </div>

            <!-- Canvas viewport -->
            <div class="relative w-full" style="height: 235px;">
                <canvas data-anim="canvas" class="w-full h-full block"></canvas>
                <!-- Progress bar -->
                <div class="absolute bottom-0 left-0 right-0 h-[3px] bg-gray-200/60 overflow-hidden">
                    <div data-anim="progress" class="h-full ${isNMOS ? 'bg-sky-500' : 'bg-red-500'}" style="width: 0%"></div>
                </div>
            </div>

            <!-- Slide selector pills + Caption -->
            <div class="p-3 bg-white border-t border-gray-200 space-y-2.5">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5" data-anim="steps">
                    ${stages.map((s, idx) => `
                        <button type="button" data-step="${idx}" class="px-2 py-1 rounded text-[10px] font-mono-code font-semibold text-center transition-colors ${idx === 0 ? 'cad-btn-active' : 'cad-btn'}">
                            ${s.short}
                        </button>
                    `).join('')}
                </div>
                <div class="text-xs space-y-0.5">
                    <div data-anim="title" class="font-semibold text-gray-900">${stages[0].title}</div>
                    <p data-anim="desc" class="text-[11px] text-gray-600 leading-relaxed">${stages[0].desc}</p>
                </div>
            </div>
        </div>
    `;

    const canvas = container.querySelector('[data-anim="canvas"]');
    const progressEl = container.querySelector('[data-anim="progress"]');
    const titleEl = container.querySelector('[data-anim="title"]');
    const descEl = container.querySelector('[data-anim="desc"]');
    const playBtn = container.querySelector('[data-anim="play"]');
    const prevBtn = container.querySelector('[data-anim="prev"]');
    const nextBtn = container.querySelector('[data-anim="next"]');
    const stepBtns = Array.from(container.querySelectorAll('[data-step]'));

    const updateCaptionUI = () => {
        const s = stages[stageIdx];
        if (titleEl) titleEl.textContent = s.title;
        if (descEl) descEl.textContent = s.desc;
        stepBtns.forEach((btn, idx) => {
            btn.className = `px-2 py-1 rounded text-[10px] font-mono-code font-semibold text-center transition-colors ${idx === stageIdx ? 'cad-btn-active' : 'cad-btn'}`;
        });
    };

    const setStage = (idx) => {
        stageIdx = (idx + stages.length) % stages.length;
        stageElapsed = 0;
        updateCaptionUI();
    };

    playBtn?.addEventListener('click', () => {
        isPlaying = !isPlaying;
        playBtn.textContent = isPlaying ? '⏸ Pausa' : '▶ Play';
        playBtn.className = `${isPlaying ? 'cad-btn-active' : 'cad-btn'} px-2.5 py-0.5 rounded text-[11px] font-semibold min-w-[72px]`;
        lastTimestamp = performance.now();
    });

    prevBtn?.addEventListener('click', () => setStage(stageIdx - 1));
    nextBtn?.addEventListener('click', () => setStage(stageIdx + 1));
    stepBtns.forEach((btn) => {
        btn.addEventListener('click', () => setStage(parseInt(btn.dataset.step, 10) || 0));
    });

    // Partículas fixas no substrato (lacunas no NMOS, eletrões no PMOS)
    const substrateCarriers = Array.from({ length: 14 }, (_, i) => ({
        rx: 0.08 + (i % 7) * 0.135 + (Math.floor(i / 7) * 0.04),
        ryBase: 0.20 + Math.floor(i / 7) * 0.36,
        phase: i * 0.9
    }));

    // Partículas móveis do canal (eletrões no NMOS, lacunas no PMOS)
    const channelCarriers = Array.from({ length: 10 }, (_, i) => ({
        t: i / 10,
        jitter: (i % 3 - 1) * 4.5
    }));

    function drawFrame(now) {
        if (!document.body.contains(canvas)) {
            stopTransistorAnimation();
            return;
        }

        const dt = Math.min(80, now - lastTimestamp);
        lastTimestamp = now;

        if (isPlaying) {
            stageElapsed += dt;
            if (stageElapsed >= STAGE_DURATION_MS) {
                stageElapsed = 0;
                stageIdx = (stageIdx + 1) % stages.length;
                updateCaptionUI();
            }
        }

        if (progressEl) {
            const pct = isPlaying ? Math.min(100, (stageElapsed / STAGE_DURATION_MS) * 100) : 100;
            progressEl.style.width = `${pct}%`;
        }

        const rect = canvas.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(200, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
            canvas.width = w * dpr;
            canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const isDark = state.isDarkRender || document.documentElement.getAttribute('data-theme') === 'dark';

        const palette = isDark
            ? {
                bg: '#121212',
                subFill: '#1f2329',
                subStroke: '#4b5563',
                wellFill: '#292f38',
                wellStroke: '#9ca3af',
                oxideFill: '#2a2a2a',
                oxideStroke: '#6b7280',
                gateOff: '#374151',
                gateOn: isNMOS ? '#ef4444' : '#38bdf8',
                wireOff: '#6b7280',
                wireOn: '#ff4e45',
                text: '#f1f1f1',
                muted: '#aaaaaa',
                electron: '#38bdf8',
                hole: '#ff6b6b',
                fieldArrow: '#facc15',
                channelFill: isNMOS ? 'rgba(56, 189, 248, 0.24)' : 'rgba(255, 78, 69, 0.24)',
                channelStroke: isNMOS ? '#38bdf8' : '#ff4e45'
            }
            : {
                bg: '#f8fafc',
                subFill: '#e2e8f0',
                subStroke: '#475569',
                wellFill: '#cbd5e1',
                wellStroke: '#1e293b',
                oxideFill: '#ffffff',
                oxideStroke: '#64748b',
                gateOff: '#1e293b',
                gateOn: isNMOS ? '#dc2626' : '#0284c7',
                wireOff: '#475569',
                wireOn: '#dc2626',
                text: '#0f172a',
                muted: '#64748b',
                electron: '#0284c7',
                hole: '#dc2626',
                fieldArrow: '#d97706',
                channelFill: isNMOS ? 'rgba(2, 132, 199, 0.18)' : 'rgba(220, 38, 38, 0.18)',
                channelStroke: isNMOS ? '#0284c7' : '#dc2626'
            };

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, w, h);

        // Geometria proporcional ao canvas
        const cx = w / 2;
        const subW = Math.min(460, w - 48);
        const subH = 112;
        const subX = cx - subW / 2;
        const subY = h - subH - 16;

        const wellW = subW * 0.24;
        const wellH = 44;
        const srcX = subX + subW * 0.08;
        const drnX = subX + subW - subW * 0.08 - wellW;
        const wellY = subY;

        const oxW = drnX - (srcX + wellW) + 28;
        const oxH = 16;
        const oxX = cx - oxW / 2;
        const oxY = subY - oxH;

        const gateW = oxW * 0.78;
        const gateH = 12;
        const gateX = cx - gateW / 2;
        const gateY = oxY - gateH;

        const channelX = srcX + wellW - 2;
        const channelW = drnX - channelX + 2;
        const channelH = 20;
        const channelY = subY + 1;

        const gateActive = stageIdx >= 1;
        const channelFormed = stageIdx >= 2;
        const conducting = stageIdx === 3;
        const stageProgress = Math.min(1, stageElapsed / 900);

        // 1. Substrato principal
        ctx.fillStyle = palette.subFill;
        ctx.strokeStyle = palette.subStroke;
        ctx.lineWidth = 1.6;
        ctx.fillRect(subX, subY, subW, subH);
        ctx.strokeRect(subX, subY, subW, subH);

        // Texto do substrato no fundo
        ctx.fillStyle = palette.muted;
        ctx.font = '600 11px Roboto, Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
            isNMOS ? 'Substrato Silício Tipo-P (lacunas +)' : 'Poço / Substrato Silício Tipo-N (eletrões e⁻)',
            cx,
            subY + subH - 14
        );

        // 2. Portadores maioritários do substrato (repelidos para baixo nos passos >= 1)
        const repelFactor = stageIdx === 0 ? 0 : (stageIdx === 1 ? stageProgress : 1);
        substrateCarriers.forEach((c) => {
            const px = subX + c.rx * subW;
            const inWell = (px > srcX - 10 && px < srcX + wellW + 10) || (px > drnX - 10 && px < drnX + wellW + 10);
            const baseOffset = inWell ? 0.56 : c.ryBase;
            const pushedY = Math.min(0.76, baseOffset + repelFactor * 0.28);
            const py = subY + pushedY * subH + Math.sin(now * 0.003 + c.phase) * 1.8;

            ctx.beginPath();
            ctx.arc(px, py, 6.5, 0, Math.PI * 2);
            ctx.fillStyle = isNMOS ? 'rgba(239,68,68,0.16)' : 'rgba(56,189,248,0.16)';
            ctx.fill();
            ctx.strokeStyle = isNMOS ? palette.hole : palette.electron;
            ctx.lineWidth = 1.1;
            ctx.stroke();

            ctx.fillStyle = isNMOS ? palette.hole : palette.electron;
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(isNMOS ? '+' : '−', px, py + 0.5);
        });

        // 3. Camada de Inversão (Canal N ou Canal P)
        if (channelFormed) {
            const grow = stageIdx === 2 ? stageProgress : 1;
            const curH = channelH * grow;
            ctx.save();
            ctx.fillStyle = palette.channelFill;
            ctx.fillRect(channelX, channelY, channelW, curH);
            ctx.strokeStyle = palette.channelStroke;
            ctx.setLineDash([4, 3]);
            ctx.lineWidth = 1.5;
            ctx.strokeRect(channelX, channelY, channelW, curH);
            ctx.restore();

            // Portadores no canal (eletrões no NMOS, lacunas no PMOS)
            const speed = conducting ? 0.00048 : 0.00004;
            channelCarriers.forEach((p) => {
                p.t = (p.t + dt * speed) % 1;
                const px = channelX + 8 + p.t * (channelW - 16);
                const py = channelY + curH / 2 + (conducting ? Math.sin(now * 0.008 + p.t * 12) * 2.5 : p.jitter * 0.4);

                ctx.beginPath();
                ctx.arc(px, py, 5.5, 0, Math.PI * 2);
                ctx.fillStyle = isNMOS ? palette.electron : palette.hole;
                ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.font = '700 9px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(isNMOS ? '−' : '+', px, py + 0.5);
            });
        }

        // 4. Regiões Fonte (Source) e Dreno (Drain)
        [
            { x: srcX, title: isNMOS ? 'N+ (Fonte)' : 'P+ (Fonte)', topLbl: isNMOS ? 'Fonte (GND)' : 'Fonte (VDD +3.3V)' },
            { x: drnX, title: isNMOS ? 'N+ (Dreno)' : 'P+ (Dreno)', topLbl: 'Dreno (Saída Y)' }
        ].forEach((well, idx) => {
            ctx.fillStyle = palette.wellFill;
            ctx.strokeStyle = palette.wellStroke;
            ctx.lineWidth = 1.6;
            ctx.fillRect(well.x, wellY, wellW, wellH);
            ctx.strokeRect(well.x, wellY, wellW, wellH);

            ctx.fillStyle = palette.text;
            ctx.font = '700 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(well.title, well.x + wellW / 2, wellY + wellH / 2);

            // Terminal metálico vertical
            const tx = well.x + wellW / 2;
            const isHot = conducting && (!isNMOS || idx === 1);
            ctx.strokeStyle = isHot ? palette.wireOn : palette.wireOff;
            ctx.lineWidth = isHot ? 2.6 : 2;
            ctx.beginPath();
            ctx.moveTo(tx, wellY);
            ctx.lineTo(tx, wellY - 46);
            ctx.stroke();

            ctx.fillStyle = palette.text;
            ctx.font = '600 11px Roboto, Inter, sans-serif';
            ctx.fillText(well.topLbl, tx, wellY - 58);
        });

        // 5. Óxido Isolante (SiO2)
        ctx.fillStyle = palette.oxideFill;
        ctx.strokeStyle = palette.oxideStroke;
        ctx.lineWidth = 1.4;
        ctx.fillRect(oxX, oxY, oxW, oxH);
        ctx.strokeRect(oxX, oxY, oxW, oxH);

        ctx.fillStyle = palette.muted;
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Óxido Isolante (SiO₂)', cx, oxY + oxH / 2);

        // 6. Eletrodo da Porta (Gate) + terminal
        const gateIsHigh = (isNMOS && gateActive) || (!isNMOS && !gateActive);
        ctx.fillStyle = gateActive ? palette.gateOn : palette.gateOff;
        ctx.fillRect(gateX, gateY, gateW, gateH);

        ctx.strokeStyle = gateIsHigh ? palette.wireOn : palette.wireOff;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx, gateY);
        ctx.lineTo(cx, gateY - 22);
        ctx.stroke();

        ctx.fillStyle = gateActive ? palette.gateOn : palette.text;
        ctx.font = '700 11.5px "JetBrains Mono", monospace';
        ctx.fillText(stages[stageIdx].gateLabel, cx, gateY - 34);

        // 7. Setas de Campo Elétrico através do óxido (Passos >= 1)
        if (gateActive) {
            const alpha = stageIdx === 1 ? (0.4 + 0.6 * Math.abs(Math.sin(now * 0.005))) : 0.72;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = palette.fieldArrow;
            ctx.fillStyle = palette.fieldArrow;
            ctx.lineWidth = 1.6;

            for (let k = -2; k <= 2; k++) {
                const ax = cx + k * (gateW * 0.18);
                const y1 = isNMOS ? (oxY + 2) : (oxY + oxH - 2);
                const y2 = isNMOS ? (oxY + oxH + 7) : (oxY - 5);
                ctx.beginPath();
                ctx.moveTo(ax, y1);
                ctx.lineTo(ax, y2);
                ctx.stroke();

                // Ponta da seta
                const dir = isNMOS ? 1 : -1;
                ctx.beginPath();
                ctx.moveTo(ax, y2);
                ctx.lineTo(ax - 3.5, y2 - dir * 5);
                ctx.lineTo(ax + 3.5, y2 - dir * 5);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }

        // 8. Seta de fluxo no passo 4 (Condução)
        if (conducting) {
            const label = isNMOS ? 'Fluxo de eletrões (e⁻) ──▶' : 'Fluxo de lacunas (h⁺) ──▶';
            ctx.fillStyle = isNMOS ? palette.electron : palette.hole;
            ctx.font = '700 10.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(label, cx, channelY + channelH + 14);
        }

        ctx.restore();
        activeRafId = requestAnimationFrame(drawFrame);
    }

    activeRafId = requestAnimationFrame(drawFrame);
}