import { getCircuitByName, isSubcircuitComp, getGateCMOSInfo } from '../core/gateMetadata.js';
import { showInspectorFor } from './inspector.js';
import { state } from '../state.js';

export function computeStats(circuit, visited = new Set()) {
    let totalPMOS = 0, totalNMOS = 0, totalGates = 0, inputPins = 0, outputPins = 0, subcircuitCount = 0;
    const breakdownMap = new Map();

    const addRow = (key, count, pmosPerUnit, nmosPerUnit, compName, inputs) => {
        if (!breakdownMap.has(key)) {
            breakdownMap.set(key, { label: key, count: 0, pmosPerUnit, nmosPerUnit, compName, inputs });
        }
        breakdownMap.get(key).count += count;
    };

    const nextVisited = new Set(visited);
    nextVisited.add(circuit.name);

    circuit.comps.forEach((comp) => {
        if (isSubcircuitComp(comp)) {
            subcircuitCount++;
            const subCirc = getCircuitByName(comp.name, comp);
            if (subCirc && !nextVisited.has(subCirc.name)) {
                const subStats = computeStats(subCirc, nextVisited);
                totalPMOS += subStats.totalPMOS;
                totalNMOS += subStats.totalNMOS;
                totalGates += subStats.totalGates;
                subStats.breakdown.forEach((r) => addRow(r.label, r.count, r.pmosPerUnit, r.nmosPerUnit, r.compName, r.inputs));
            }
            return;
        }

        const info = getGateCMOSInfo(comp.name, comp.inputs);
        if (info.isGate) {
            totalGates++;
            totalPMOS += info.pmos;
            totalNMOS += info.nmos;
            addRow(info.label, 1, info.pmos, info.nmos, comp.name, comp.inputs);
        } else if (['Pin', 'Clock', 'Constant', 'LED', 'Probe'].includes(comp.name)) {
            if (comp.isOutput) outputPins++;
            else inputPins++;
        }
    });

    return {
        circuitName: circuit.name,
        totalTransistors: totalPMOS + totalNMOS,
        totalPMOS, totalNMOS, totalGates, inputPins, outputPins, subcircuitCount,
        totalWires: circuit.wires.length,
        breakdown: Array.from(breakdownMap.values())
    };
}

export function updateStatsUI(stats) {
    document.getElementById('details-circuit-name').textContent = stats.circuitName;
    document.getElementById('stat-total-transistors').textContent = stats.totalTransistors;
    document.getElementById('stat-pmos').textContent = stats.totalPMOS;
    document.getElementById('stat-nmos').textContent = stats.totalNMOS;

    const total = stats.totalTransistors || 0;
    const pPct = total > 0 ? Math.round((stats.totalPMOS / total) * 100) : 50;
    const nPct = total > 0 ? 100 - pPct : 50;
    document.getElementById('stat-ratio-label').textContent = `${pPct}% / ${nPct}%`;
    document.getElementById('bar-pmos').style.width = `${pPct}%`;
    document.getElementById('bar-nmos').style.width = `${nPct}%`;

    document.getElementById('stat-gates').textContent = stats.totalGates;
    document.getElementById('stat-pins').textContent = `${stats.inputPins} / ${stats.outputPins}`;
    document.getElementById('stat-wires').textContent = stats.totalWires;

    const tbody = document.getElementById('details-table-body');
    tbody.innerHTML = '';
    if (stats.breakdown.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="px-2.5 py-3 text-center text-gray-400">Nenhuma porta lógica encontrada.</td></tr>`;
        return;
    }
    stats.breakdown.forEach((row) => {
        const tr = document.createElement('tr');
        tr.className = 'cursor-pointer hover:bg-gray-100 transition-colors';
        tr.title = 'Clique para ver o Símbolo, Diagrama de Venn e física desta porta';
        const rowTotal = row.count * (row.pmosPerUnit + row.nmosPerUnit);
        tr.innerHTML = `
            <td class="px-2.5 py-1.5 font-medium text-gray-900">${row.label}</td>
            <td class="px-1.5 py-1.5 text-center font-mono-code text-gray-700">${row.count}</td>
            <td class="px-1.5 py-1.5 text-center font-mono-code text-gray-500">${row.pmosPerUnit}/${row.nmosPerUnit}</td>
            <td class="px-2.5 py-1.5 text-right font-mono-code font-semibold text-gray-900">${rowTotal}</td>
        `;
        tr.addEventListener('click', () => {
            showInspectorFor({
                kind: 'gate',
                comp: { id: '', name: row.compName, inputs: row.inputs }
            }, true);
        });
        tbody.appendChild(tr);
    });

    // Métricas de Engenharia (Caminho Crítico & Atraso de Propagação)
    const depthEl = document.getElementById('stat-critical-depth');
    const delayEl = document.getElementById('stat-est-delay');
    const freqEl = document.getElementById('stat-est-freq');
    const pathEl = document.getElementById('stat-critical-path-str');
    const seqTag = document.getElementById('stat-seq-tag');

    if (depthEl && state.simulator && typeof state.simulator.computeCriticalPath === 'function') {
        const cp = state.simulator.computeCriticalPath();
        depthEl.textContent = `${cp.depth} Δ`;
        delayEl.textContent = `${cp.estDelayPs} ps`;
        if (freqEl) {
            freqEl.textContent = cp.maxFreqGhz ? `f_max ≈ ${cp.maxFreqGhz} GHz` : '~35 ps / porta';
        }
        if (pathEl) {
            const pathText = cp.pathNames.length > 0 ? cp.pathNames.join(' → ') : 'Sem portas lógicas';
            pathEl.textContent = pathText;
            pathEl.title = `Caminho crítico: ${pathText}`;
        }
        if (seqTag) {
            seqTag.textContent = cp.isSequential ? 'Sequencial' : 'Combinacional';
        }
        // Atualizar HUD do canto inferior esquerdo
        const hudDelay = document.getElementById('hud-delay');
        const hudPower = document.getElementById('hud-power');
        if (hudDelay) {
            hudDelay.textContent = `${cp.estDelayPs} ps (${cp.depth}Δ)`;
        }
        if (hudPower) {
            const isSwitching = state.isInteractive && state.simulator.lastChangedGates && state.simulator.lastChangedGates.size > 0;
            if (isSwitching) {
                const dynUw = state.simulator.lastChangedGates.size * 12;
                hudPower.textContent = `~${dynUw} µW (comutação)`;
            } else {
                hudPower.textContent = '~0 µW (estático)';
            }
        }
    }
}