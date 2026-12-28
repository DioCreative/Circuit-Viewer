import { state } from '../state.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { startSlowMoPropagation } from './slowMo.js';
import { toggleInteractiveMode } from './controls.js';

export function renderTruthTable() {
    const badgeEl = document.getElementById('truth-table-badge');
    const noteEl = document.getElementById('truth-table-note');
    const headEl = document.getElementById('truth-table-head');
    const bodyEl = document.getElementById('truth-table-body');
    if (!state.simulator || !headEl || !bodyEl) return;

    const tt = state.simulator.computeTruthTable();
    headEl.innerHTML = '';
    bodyEl.innerHTML = '';

    if (!tt.supported) {
        badgeEl.textContent = 'Indisponível';
        noteEl.textContent = tt.reason;
        return;
    }

    badgeEl.textContent = tt.isSequential ? 'Sequencial (Memória)' : 'Combinacional';
    noteEl.textContent = tt.isSequential
        ? 'Circuito com realimentação: os valores refletem a transição a partir do estado atual. Clique numa linha para testar.'
        : 'Clique numa linha para aplicar essas entradas ao circuito.';

    // Header row
    const trH = document.createElement('tr');
    tt.inputs.forEach((p, idx) => {
        const th = document.createElement('th');
        th.className = `px-1.5 py-1.5 font-semibold text-gray-800 ${idx === tt.inputs.length - 1 ? 'border-r-2 border-gray-300' : ''}`;
        th.textContent = p.label;
        trH.appendChild(th);
    });
    tt.outputs.forEach((p) => {
        const th = document.createElement('th');
        th.className = 'px-1.5 py-1.5 font-semibold text-gray-900';
        th.textContent = p.label;
        trH.appendChild(th);
    });
    headEl.appendChild(trH);

    // Current live input vector for highlighting the active row
    const currentInVals = tt.inputs.map(p => state.simulator.inputValues.get(p.id) || 0);

    tt.rows.forEach((row) => {
        const isActive = row.inVals.every((v, i) => v === currentInVals[i]);
        const tr = document.createElement('tr');
        tr.className = `truth-row ${isActive ? 'truth-row-active font-semibold' : ''}`;

        row.inVals.forEach((v, idx) => {
            const td = document.createElement('td');
            td.className = `px-1.5 py-1 ${v ? 'text-[#dc2626]' : 'text-gray-700'} ${idx === row.inVals.length - 1 ? 'border-r-2 border-gray-300' : ''}`;
            td.textContent = v;
            tr.appendChild(td);
        });
        row.outVals.forEach((v, idx) => {
            const td = document.createElement('td');
            const valCls = v === 1
                ? 'text-[#dc2626]'
                : (v === 'Z'
                    ? 'text-blue-600 dark:text-cyan-400'
                    : (v === 'E' ? 'text-amber-500' : 'text-gray-900'));
            td.className = `px-1.5 py-1 font-semibold whitespace-nowrap ${valCls}`;
            if (row.dependsOnState && row.dependsOnState[idx]) {
                td.innerHTML = `${v} <span class="text-[9px] font-normal text-gray-500">(Q_old)</span>`;
            } else {
                td.textContent = v;
            }
            tr.appendChild(td);
        });

        tr.addEventListener('click', () => {
            if (!state.isInteractive) toggleInteractiveMode();
            const map = new Map();
            tt.inputs.forEach((p, i) => map.set(p.id, row.inVals[i]));
            if (state.isSlowMo) {
                startSlowMoPropagation(() => state.simulator.setInputValuesStep0(map));
            } else {
                state.simulator.setInputValues(map);
                renderActiveCircuit(false);
                recordTimingSample(false);
                renderTruthTable();
            }
        });

        bodyEl.appendChild(tr);
    });
}
