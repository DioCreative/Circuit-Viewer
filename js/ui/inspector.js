import { state } from '../state.js';
import { getUITheme } from '../theme.js';
import { getGateCMOSInfo } from '../core/gateMetadata.js';
import { CircuitSimulator } from '../core/simulator.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { renderTruthTable } from './truthTable.js';
import { setViewMode } from './controls.js';
import { getClockConfig, toggleClockRun, setClockFreq, tickClockOnce } from './clockManager.js';
import { toggleInteractiveMode } from './controls.js';


function buildGateSymbolSVG(name) {
    const isDark = state.isDarkRender || document.documentElement.getAttribute('data-theme') === 'dark';
    const stroke = isDark ? '#e4e4e7' : '#111827';
    const fill = isDark ? '#18181b' : '#ffffff';
    const lblMuted = isDark ? '#a1a1aa' : '#4b5563';
    let body = '';
    if (name === 'NOT Gate') {
        body = `
            <line x1="12" y1="32" x2="36" y2="32" stroke="${stroke}" stroke-width="2"/>
            <polygon points="36,16 36,48 68,32" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <circle cx="73" cy="32" r="4.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <line x1="77.5" y1="32" x2="104" y2="32" stroke="${stroke}" stroke-width="2"/>
            <text x="6" y="35" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">A</text>
            <text x="107" y="35" font-size="9" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">Y</text>
        `;
    } else if (name === 'Buffer' || name === 'Controlled Buffer') {
        const isCtrl = name === 'Controlled Buffer';
        const ctrlLine = isCtrl
            ? `<line x1="54" y1="40" x2="54" y2="56" stroke="${stroke}" stroke-width="2"/>
               <text x="60" y="57" font-size="8.5" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">EN</text>`
            : '';
        body = `
            <line x1="12" y1="32" x2="36" y2="32" stroke="${stroke}" stroke-width="2"/>
            <polygon points="36,16 36,48 72,32" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            <line x1="72" y1="32" x2="104" y2="32" stroke="${stroke}" stroke-width="2"/>
            ${ctrlLine}
            <text x="6" y="35" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">A</text>
            <text x="107" y="35" font-size="9" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">Y</text>
        `;
    } else if (name === 'AND Gate' || name === 'NAND Gate') {
        const hasBubble = name === 'NAND Gate';
        const outStart = hasBubble ? 83 : 74;
        const bubble = hasBubble ? `<circle cx="78.5" cy="32" r="4.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` : '';
        body = `
            <line x1="12" y1="22" x2="34" y2="22" stroke="${stroke}" stroke-width="2"/>
            <line x1="12" y1="42" x2="34" y2="42" stroke="${stroke}" stroke-width="2"/>
            <path d="M34,14 L56,14 A18,18 0 0,1 56,50 L34,50 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            ${bubble}
            <line x1="${outStart}" y1="32" x2="104" y2="32" stroke="${stroke}" stroke-width="2"/>
            <text x="4" y="25" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">A</text>
            <text x="4" y="45" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">B</text>
            <text x="107" y="35" font-size="9" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">Y</text>
        `;
    } else if (['OR Gate', 'NOR Gate', 'XOR Gate', 'XNOR Gate'].includes(name)) {
        const hasBubble = name === 'NOR Gate' || name === 'XNOR Gate';
        const isXor = name === 'XOR Gate' || name === 'XNOR Gate';
        const outStart = hasBubble ? 85 : 76;
        const bubble = hasBubble ? `<circle cx="80.5" cy="32" r="4.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` : '';
        const xorArc = isXor ? `<path d="M27,14 Q36,32 27,50" fill="none" stroke="${stroke}" stroke-width="2"/>` : '';
        body = `
            <line x1="12" y1="22" x2="${isXor ? 30 : 36}" y2="22" stroke="${stroke}" stroke-width="2"/>
            <line x1="12" y1="42" x2="${isXor ? 30 : 36}" y2="42" stroke="${stroke}" stroke-width="2"/>
            ${xorArc}
            <path d="M33,14 Q57,14 76,32 Q57,50 33,50 Q42,32 33,14 Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
            ${bubble}
            <line x1="${outStart}" y1="32" x2="104" y2="32" stroke="${stroke}" stroke-width="2"/>
            <text x="4" y="25" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">A</text>
            <text x="4" y="45" font-size="9" font-weight="700" fill="${lblMuted}" font-family="JetBrains Mono, monospace">B</text>
            <text x="107" y="35" font-size="9" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">Y</text>
        `;
    }
    return `<svg viewBox="0 0 120 64" class="w-full h-14">${body}</svg>`;
}

function buildVennDiagramSVG(name) {
    const hi = '#22d3ee';   // Região verdadeira (saída = 1)
    const lo = '#f3f4f6';   // Região falsa (saída = 0)
    const stroke = '#111827';
    const uid = 'v_' + name.replace(/[^a-zA-Z0-9]/g, '');

    if (name === 'NOT Gate' || name === 'Buffer') {
        const bg = name === 'NOT Gate' ? hi : lo;
        const inner = name === 'NOT Gate' ? lo : hi;
        return `
            <svg viewBox="0 0 120 64" class="w-full h-14 rounded border border-gray-200">
                <rect x="0" y="0" width="120" height="64" fill="${bg}"/>
                <circle cx="60" cy="32" r="21" fill="${inner}" stroke="${stroke}" stroke-width="1.8"/>
                <text x="60" y="35" text-anchor="middle" font-size="10" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">A</text>
            </svg>
        `;
    }

    // 2-input Venn Diagram (A = left circle cx=46, B = right circle cx=74, r=21)
    let bg = lo, leftFill = lo, rightFill = lo, interFill = lo;
    switch (name) {
        case 'AND Gate':  interFill = hi; break;
        case 'NAND Gate': bg = hi; leftFill = hi; rightFill = hi; interFill = lo; break;
        case 'OR Gate':   leftFill = hi; rightFill = hi; interFill = hi; break;
        case 'NOR Gate':  bg = hi; leftFill = lo; rightFill = lo; interFill = lo; break;
        case 'XOR Gate':  leftFill = hi; rightFill = hi; interFill = lo; break;
        case 'XNOR Gate': bg = hi; leftFill = lo; rightFill = lo; interFill = hi; break;
        default: break;
    }

    return `
        <svg viewBox="0 0 120 64" class="w-full h-14 rounded border border-gray-200">
            <defs>
                <clipPath id="${uid}_clipA"><circle cx="46" cy="32" r="21"/></clipPath>
            </defs>
            <rect x="0" y="0" width="120" height="64" fill="${bg}"/>
            <circle cx="46" cy="32" r="21" fill="${leftFill}"/>
            <circle cx="74" cy="32" r="21" fill="${rightFill}"/>
            <circle cx="74" cy="32" r="21" fill="${interFill}" clip-path="url(#${uid}_clipA)"/>
            <circle cx="46" cy="32" r="21" fill="none" stroke="${stroke}" stroke-width="1.6"/>
            <circle cx="74" cy="32" r="21" fill="none" stroke="${stroke}" stroke-width="1.6"/>
            <text x="38" y="35" text-anchor="middle" font-size="9.5" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">A</text>
            <text x="82" y="35" text-anchor="middle" font-size="9.5" font-weight="700" fill="${stroke}" font-family="JetBrains Mono, monospace">B</text>
        </svg>
    `;
}

function buildGateVisualHTML(gateName) {
    return `
        <div class="col-span-3 grid grid-cols-2 gap-2 mt-1.5 text-left">
            <div class="bg-gray-50 border border-gray-200 rounded p-2">
                <div class="text-[9px] uppercase tracking-wider text-gray-500 font-semibold mb-1 text-center">Símbolo da Porta</div>
                ${buildGateSymbolSVG(gateName)}
            </div>
            <div class="bg-gray-50 border border-gray-200 rounded p-2">
                <div class="text-[9px] uppercase tracking-wider text-gray-500 font-semibold mb-1 text-center">Diagrama de Venn</div>
                ${buildVennDiagramSVG(gateName)}
            </div>
        </div>
    `;
}


function formatSignalBadge(val) {
    if (val === 'Z') {
        return { text: 'Z (Alta Impedância)', cls: 'text-blue-600 dark:text-cyan-400' };
    }
    if (val === 'E') {
        return { text: 'E (Conflito de Bus)', cls: 'text-amber-500' };
    }
    if (val === 1) {
        return { text: '1 (+3.3 V)', cls: 'text-red-600' };
    }
    return { text: '0 (0 V / GND)', cls: 'text-gray-900' };
}

export function showInspectorFor(data, switchTab = true) {
    state.selectedItem = data;
    if (switchTab) setSidebarTab('inspector');

    document.getElementById('inspector-empty').classList.add('hidden');
    document.getElementById('inspector-content').classList.remove('hidden');

    const catEl = document.getElementById('insp-category');
    const titleEl = document.getElementById('insp-title');
    const stateEl = document.getElementById('insp-live-state');
    const metricsEl = document.getElementById('insp-metrics');
    const physEl = document.getElementById('insp-physics-text');

    const clockControlsEl = document.getElementById('insp-clock-controls');
    if (clockControlsEl) {
        clockControlsEl.classList.add('hidden');
        clockControlsEl.innerHTML = '';
    }

    if (data.kind === 'clock') {
        const comp = data.comp;
        const cfg = getClockConfig(comp.id);
        const liveVal = state.simulator ? state.simulator.getPointValue(comp.loc) : (data.val || 0);
        const periodMs = Math.round(1000 / cfg.freqHz);

        document.getElementById('insp-category').textContent = 'Gerador de Relógio (Clock)';
        document.getElementById('insp-title').textContent = comp.label ? `Clock · ${comp.label}` : 'Clock (Sinal Periódico)';
        document.getElementById('insp-live-state').textContent = state.isInteractive
            ? `Estado atual: ${liveVal ? 'HIGH (1 / +3.3V)' : 'LOW (0 / 0V)'} · ${cfg.running ? 'A correr' : 'Em pausa'}`
            : 'Modo Interativo desligado (carrega em Play ou +1 Pulso para ativar)';

        document.getElementById('insp-metrics').innerHTML = `
            <div class="border border-gray-200 rounded p-2 bg-white">
                <div class="text-[10px] text-gray-500">Frequência</div>
                <div id="insp-clk-freq-val" class="font-mono-code text-xs font-bold text-gray-900">${cfg.freqHz} Hz</div>
            </div>
            <div class="border border-gray-200 rounded p-2 bg-white">
                <div class="text-[10px] text-gray-500">Período (T)</div>
                <div id="insp-clk-period-val" class="font-mono-code text-xs font-bold text-gray-900">${periodMs} ms</div>
            </div>
            <div class="border border-gray-200 rounded p-2 bg-white">
                <div class="text-[10px] text-gray-500">Saída</div>
                <div id="insp-clk-out-val" class="font-mono-code text-xs font-bold ${liveVal && state.isInteractive ? 'text-red-600' : 'text-gray-900'}">${liveVal}</div>
            </div>
        `;

        document.getElementById('insp-physics-text').textContent =
            'O Clock gera uma onda quadrada periódica (alternando entre 0V e +3.3V) que sincroniza circuitos sequenciais como Latches, Flip-Flops e Contadores. A frequência (f = 1/T) define quantos ciclos completos ocorrem por segundo.';
        state.currentGuideTopic = 'propagation';

        if (clockControlsEl) {
            clockControlsEl.classList.remove('hidden');
            clockControlsEl.innerHTML = `
                <div class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Controlo do Clock</div>
                <div class="flex gap-2">
                    <button id="btn-clk-play" class="flex-1 ${cfg.running ? 'interactive-on' : 'cad-btn-active'} py-1.5 px-3 rounded text-xs font-semibold">
                        ${cfg.running ? '⏸ Pausar' : '▶ Iniciar'}
                    </button>
                    <button id="btn-clk-tick" class="cad-btn py-1.5 px-3 rounded text-xs font-mono-code font-semibold" title="Alternar 1 transição manualmente">
                        +1 Pulso
                    </button>
                </div>
                <div class="space-y-1.5">
                    <div class="flex items-center justify-between text-[11px]">
                        <span class="text-gray-600 font-medium">Velocidade (Hz)</span>
                        <span id="lbl-clk-slider" class="font-mono-code font-semibold text-gray-900">${cfg.freqHz} Hz</span>
                    </div>
                    <input id="inp-clk-freq" type="range" min="0.25" max="5" step="0.25" value="${cfg.freqHz}" class="w-full cursor-pointer">
                    <div class="grid grid-cols-4 gap-1 pt-0.5">
                        <button data-hz="0.5" class="clk-preset cad-btn py-1 rounded text-[10px] font-mono-code">0.5 Hz</button>
                        <button data-hz="1" class="clk-preset cad-btn py-1 rounded text-[10px] font-mono-code">1 Hz</button>
                        <button data-hz="2" class="clk-preset cad-btn py-1 rounded text-[10px] font-mono-code">2 Hz</button>
                        <button data-hz="4" class="clk-preset cad-btn py-1 rounded text-[10px] font-mono-code">4 Hz</button>
                    </div>
                </div>
            `;

            const refreshLiveReadout = () => {
                const v = state.simulator ? state.simulator.getPointValue(comp.loc) : 0;
                const c = getClockConfig(comp.id);
                const stateEl = document.getElementById('insp-live-state');
                const outEl = document.getElementById('insp-clk-out-val');
                if (stateEl) {
                    stateEl.textContent = `Estado atual: ${v ? 'HIGH (1 / +3.3V)' : 'LOW (0 / 0V)'} · ${c.running ? 'A correr' : 'Em pausa'}`;
                }
                if (outEl) {
                    outEl.textContent = String(v);
                    outEl.className = `font-mono-code text-xs font-bold ${v ? 'text-red-600' : 'text-gray-900'}`;
                }
            };

            const ensureInteractive = () => {
                if (!state.isInteractive) toggleInteractiveMode();
            };

            document.getElementById('btn-clk-play')?.addEventListener('click', () => {
                ensureInteractive();
                const nowRunning = toggleClockRun(comp.id, refreshLiveReadout);
                const btn = document.getElementById('btn-clk-play');
                if (btn) {
                    btn.textContent = nowRunning ? '⏸ Pausar' : '▶ Iniciar';
                    btn.className = `flex-1 ${nowRunning ? 'interactive-on' : 'cad-btn-active'} py-1.5 px-3 rounded text-xs font-semibold`;
                }
                refreshLiveReadout();
            });

            document.getElementById('btn-clk-tick')?.addEventListener('click', () => {
                ensureInteractive();
                tickClockOnce(comp.id, refreshLiveReadout);
            });

            const updateFreq = (hz) => {
                const applied = setClockFreq(comp.id, hz, refreshLiveReadout);
                const slider = document.getElementById('inp-clk-freq');
                const lbl = document.getElementById('lbl-clk-slider');
                const fVal = document.getElementById('insp-clk-freq-val');
                const pVal = document.getElementById('insp-clk-period-val');
                if (slider) slider.value = String(applied);
                if (lbl) lbl.textContent = `${applied} Hz`;
                if (fVal) fVal.textContent = `${applied} Hz`;
                if (pVal) pVal.textContent = `${Math.round(1000 / applied)} ms`;
            };

            document.getElementById('inp-clk-freq')?.addEventListener('input', (e) => updateFreq(e.target.value));
            clockControlsEl.querySelectorAll('.clk-preset').forEach((btn) => {
                btn.addEventListener('click', () => updateFreq(btn.dataset.hz));
            });
        }
        return;
    }
    else if (data.kind === 'transistor') {
        const isPMOS = data.mosType === 'PMOS';
        state.currentGuideTopic = isPMOS ? 'pmos' : 'nmos';
        catEl.textContent = isPMOS ? 'Transístor PMOS (Pull-Up)' : 'Transístor NMOS (Pull-Down)';
        titleEl.textContent = data.label;
        const vStr = data.gateVal ? '+3.3V (1)' : '0V (0)';
        const stStr = data.conducts ? 'CONDUÇÃO (ON)' : 'CORTE (OFF)';
        stateEl.innerHTML = state.isInteractive
            ? `Porta (${data.inputName}): <strong>${vStr}</strong><br>Canal: <strong class="${data.conducts ? 'text-red-600' : 'text-gray-500'}">${stStr}</strong>`
            : `Ative o <strong>Modo Interativo</strong> para ver o estado ON/OFF em tempo real.`;

        metricsEl.innerHTML = `
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Tipo</div><div class="font-mono-code text-xs font-bold">${data.mosType}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Ativa com</div><div class="font-mono-code text-xs font-bold">${isPMOS ? '0 (0V)' : '1 (+3.3V)'}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Portadores</div><div class="font-mono-code text-xs font-bold">${isPMOS ? 'Lacunas' : 'Eletrões'}</div></div>
        `;
        physEl.textContent = isPMOS
            ? 'Num PMOS, o canal de lacunas forma-se quando a Porta está a 0V (tensão negativa face à Fonte em +3.3V). A bolinha na porta indica esta lógica ativa a nível baixo. É usado na rede Pull-Up para levar a saída a +3.3V.'
            : 'Num NMOS, uma tensão positiva na Porta (+3.3V) atravessa o isolante de SiO₂ como campo elétrico, atraindo eletrões para formar uma camada de inversão condutora entre Fonte e Dreno. É usado na rede Pull-Down para ligar a saída a GND (0V).';
    }
    else if (data.kind === 'gate') {
        const comp = data.comp;
        const info = getGateCMOSInfo(comp.name, comp.inputs);
        state.currentGuideTopic = info.topic;
        catEl.textContent = 'Porta Lógica CMOS';
        titleEl.textContent = info.label;
        if (state.isInteractive && state.simulator) {
            const st = state.simulator.getGateState(data.fullId || comp.id);
            const outFmt = formatSignalBadge(st.out);
            stateEl.innerHTML = `Entradas: <strong>[${st.ins.join(', ')}]</strong> → Saída: <strong class="${outFmt.cls}">${outFmt.text}</strong>`;
        } else {
            stateEl.textContent = 'Ative o Modo Interativo para simular esta porta.';
        }
        metricsEl.innerHTML = `
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Entradas</div><div class="font-mono-code text-xs font-bold">${info.inputs}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">PMOS</div><div class="font-mono-code text-xs font-bold">${info.pmos}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">NMOS</div><div class="font-mono-code text-xs font-bold">${info.nmos}</div></div>
            ${buildGateVisualHTML(comp.name)}
        `;
        physEl.textContent = info.topology;
    }
    else if (data.kind === 'subcircuit') {
        state.currentGuideTopic = 'hierarchy';
        const { comp, subCirc, stats } = data;
        catEl.textContent = 'Bloco de Sub-circuito';
        titleEl.textContent = comp.name;
        stateEl.innerHTML = `
            <div class="flex flex-col gap-1.5">
                <button id="btn-insp-open-sub" class="cad-btn px-2 py-1 rounded text-[11px] font-semibold">Abrir Sub-circuito</button>
                <button id="btn-insp-view-complete" class="cad-btn-active px-2 py-1 rounded text-[11px] font-semibold">Ver na Vista Completa</button>
            </div>
        `;
        metricsEl.innerHTML = `
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Portas</div><div class="font-mono-code text-xs font-bold">${stats.totalGates}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">PMOS</div><div class="font-mono-code text-xs font-bold">${stats.totalPMOS}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">NMOS</div><div class="font-mono-code text-xs font-bold">${stats.totalNMOS}</div></div>
        `;
        physEl.textContent = `Este bloco encapsula o sub-circuito "${comp.name}" (${stats.totalTransistors} transístores no total). Use a Vista Completa para expandir todo o seu interior e ver cada porta e transístor organizado automaticamente.`;

        document.getElementById('btn-insp-open-sub').addEventListener('click', () => {
            const idx = state.loadedCircuits.findIndex(c => c.name === subCirc.name);
            if (idx >= 0) {
                state.activeCircuitIndex = idx;
                document.getElementById('circuit-select').value = idx;
                state.simulator = new CircuitSimulator(state.loadedCircuits[state.activeCircuitIndex]);
                renderActiveCircuit(true);
                recordTimingSample(true);
                renderTruthTable();
            }
        });
        document.getElementById('btn-insp-view-complete').addEventListener('click', () => {
            setViewMode('complete');
        });
    }
    else if (data.kind === 'pin') {
        state.currentGuideTopic = 'memory';
        const comp = data.comp;
        catEl.textContent = comp.isOutput ? 'Pino de Saída' : 'Pino de Entrada';
        titleEl.textContent = comp.label ? `Pino "${comp.label}"` : (comp.isOutput ? 'Saída Digital' : 'Entrada Digital');
        const pinFmt = formatSignalBadge(data.val);
        stateEl.innerHTML = state.isInteractive
            ? `Nível Atual: <strong class="${pinFmt.cls}">${pinFmt.text}</strong>`
            : 'Ative o Modo Interativo para alterar ou ler o nível lógico.';
        metricsEl.innerHTML = '';
        physEl.textContent = comp.isOutput
            ? 'Lê o potencial elétrico na saída do circuito: +3.3V corresponde ao nível lógico 1 e 0V (GND) ao nível lógico 0.'
            : 'Aplica uma tensão controlada (+3.3V para 1 ou 0V para 0) aos condutores e às portas dos transístores ligados a este nó.';
    }
    else if (data.kind === 'wire') {
        state.currentGuideTopic = 'memory';
        catEl.textContent = 'Condutor Elétrico (Fio)';
        titleEl.textContent = 'Ligação de Sinal';
        const wireFmt = formatSignalBadge(data.val);
        stateEl.innerHTML = state.isInteractive
            ? `Potencial: <strong class="${wireFmt.cls}">${wireFmt.text}</strong>`
            : 'Ative o Modo Interativo para visualizar a energia neste cabo.';
        metricsEl.innerHTML = '';
        physEl.textContent = 'Os fios metálicos (cobre/alumínio nos circuitos integrados) equipotencializam todos os terminais ligados ao mesmo nó, propagando a tensão elétrica quase instantaneamente.';
    }
}

export function setSidebarTab(tab) {
    const btnSys = document.getElementById('tab-btn-system');
    const btnInsp = document.getElementById('tab-btn-inspector');
    const panelSys = document.getElementById('tab-panel-system');
    const panelInsp = document.getElementById('tab-panel-inspector');

    if (tab === 'system') {
        btnSys.className = 'flex-1 py-2.5 text-xs font-semibold text-gray-900 border-b-2 border-gray-900 bg-white';
        btnInsp.className = 'flex-1 py-2.5 text-xs font-medium text-gray-500 hover:text-gray-800 border-b-2 border-transparent';
        panelSys.classList.remove('hidden');
        panelInsp.classList.add('hidden');
    } else {
        btnInsp.className = 'flex-1 py-2.5 text-xs font-semibold text-gray-900 border-b-2 border-gray-900 bg-white';
        btnSys.className = 'flex-1 py-2.5 text-xs font-medium text-gray-500 hover:text-gray-800 border-b-2 border-transparent';
        panelInsp.classList.remove('hidden');
        panelSys.classList.add('hidden');
    }
}