import { state } from '../state.js';
import { PHYSICS_TOPICS } from '../data/physicsTopics.js';
import { getGateCMOSInfo } from '../core/gateMetadata.js';
import { CircuitSimulator } from '../core/simulator.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { renderTruthTable } from './truthTable.js';
import { setViewMode } from './controls.js';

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

    if (data.kind === 'transistor') {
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
            stateEl.innerHTML = `Entradas: <strong>[${st.ins.join(', ')}]</strong> → Saída: <strong class="${st.out ? 'text-red-600' : 'text-gray-900'}">${st.out}</strong>`;
        } else {
            stateEl.textContent = 'Ative o Modo Interativo para simular esta porta.';
        }
        metricsEl.innerHTML = `
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">Entradas</div><div class="font-mono-code text-xs font-bold">${info.inputs}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">PMOS</div><div class="font-mono-code text-xs font-bold">${info.pmos}</div></div>
            <div class="bg-gray-50 border border-gray-200 rounded py-1.5"><div class="text-[9px] text-gray-500">NMOS</div><div class="font-mono-code text-xs font-bold">${info.nmos}</div></div>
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
        stateEl.innerHTML = state.isInteractive
            ? `Nível Atual: <strong class="${data.val ? 'text-red-600' : 'text-gray-900'}">${data.val} (${data.val ? '+3.3V' : '0V / GND'})</strong>`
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
        stateEl.innerHTML = state.isInteractive
            ? `Potencial: <strong class="${data.val ? 'text-red-600' : 'text-gray-900'}">${data.val ? '+3.3V (Nível 1)' : '0V / GND (Nível 0)'}</strong>`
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

export function openPhysicsModal(topic = 'nmos') {
    document.getElementById('physics-modal').classList.remove('hidden');
    selectPhysicsTopic(topic);
}

export function selectPhysicsTopic(topic) {
    const content = document.getElementById('physics-content');
    content.innerHTML = PHYSICS_TOPICS[topic] || PHYSICS_TOPICS.nmos;
    content.scrollTop = 0;

    document.querySelectorAll('.physics-nav-btn').forEach((btn) => {
        if (btn.dataset.topic === topic) {
            btn.className = 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-semibold bg-gray-900 text-white whitespace-nowrap';
        } else {
            btn.className = 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-medium text-gray-700 hover:bg-gray-200 whitespace-nowrap';
        }
    });
}
