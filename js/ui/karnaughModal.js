import { state } from '../state.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { recordTimingSample } from './timingDiagram.js';
import { renderTruthTable } from './truthTable.js';
import { startSlowMoPropagation } from './slowMo.js';
import { toggleInteractiveMode } from './controls.js';

const GROUP_PALETTE = [
    { border: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)', text: '#ef4444' },   // Vermelho
    { border: '#3b82f6', bg: 'rgba(59, 130, 246, 0.16)', text: '#3b82f6' },  // Azul
    { border: '#10b981', bg: 'rgba(16, 185, 129, 0.16)', text: '#10b981' },  // Verde
    { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.18)', text: '#d97706' },  // Âmbar
    { border: '#a855f7', bg: 'rgba(168, 85, 247, 0.16)', text: '#a855f7' },  // Roxo
    { border: '#06b6d4', bg: 'rgba(6, 182, 212, 0.16)', text: '#0891b2' }    // Ciano
];

let activeOutputIndex = 0;

function toBin(num, bits) {
    return num.toString(2).padStart(bits, '0');
}

function countOnes(binStr) {
    let c = 0;
    for (let i = 0; i < binStr.length; i++) if (binStr[i] === '1') c++;
    return c;
}

function combinePatterns(a, b) {
    let diff = 0;
    let out = '';
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            diff++;
            out += '-';
            if (diff > 1) return null;
        } else {
            out += a[i];
        }
    }
    return diff === 1 ? out : null;
}

function patternCoversMinterm(pattern, minterm, numVars) {
    const bin = toBin(minterm, numVars);
    for (let i = 0; i < numVars; i++) {
        if (pattern[i] !== '-' && pattern[i] !== bin[i]) return false;
    }
    return true;
}

/**
 * Algoritmo Quine-McCluskey (exato para 1 a 4 variáveis).
 * Devolve os implicantes primos mínimos que cobrem todos os mintermos.
 */
function solveQuineMcCluskey(minterms, numVars) {
    if (minterms.length === 0) return [];
    const total = 1 << numVars;
    if (minterms.length === total) {
        return [{ pattern: '-'.repeat(numVars), minterms: [...minterms] }];
    }

    let current = minterms.map((m) => ({
        pattern: toBin(m, numVars),
        minterms: [m],
        used: false
    }));

    const primeImplicants = [];

    while (current.length > 0) {
        const groups = new Map();
        current.forEach((item) => {
            const ones = countOnes(item.pattern);
            if (!groups.has(ones)) groups.set(ones, []);
            groups.get(ones).push(item);
        });

        const nextMap = new Map();
        const sortedKeys = Array.from(groups.keys()).sort((a, b) => a - b);

        for (let k = 0; k < sortedKeys.length - 1; k++) {
            const gA = groups.get(sortedKeys[k]) || [];
            const gB = groups.get(sortedKeys[k + 1]) || [];
            if (sortedKeys[k + 1] - sortedKeys[k] !== 1) continue;

            for (const a of gA) {
                for (const b of gB) {
                    const combined = combinePatterns(a.pattern, b.pattern);
                    if (combined) {
                        a.used = true;
                        b.used = true;
                        if (!nextMap.has(combined)) {
                            const mergedMinterms = Array.from(new Set([...a.minterms, ...b.minterms])).sort((x, y) => x - y);
                            nextMap.set(combined, { pattern: combined, minterms: mergedMinterms, used: false });
                        }
                    }
                }
            }
        }

        current.forEach((item) => {
            if (!item.used && !primeImplicants.some(pi => pi.pattern === item.pattern)) {
                primeImplicants.push({ pattern: item.pattern, minterms: item.minterms });
            }
        });

        current = Array.from(nextMap.values());
    }

    // 1) Selecionar Implicantes Primos Essenciais
    const selected = [];
    const covered = new Set();

    minterms.forEach((m) => {
        const covering = primeImplicants.filter(pi => patternCoversMinterm(pi.pattern, m, numVars));
        if (covering.length === 1) {
            const pi = covering[0];
            if (!selected.includes(pi)) {
                selected.push(pi);
                pi.minterms.forEach(x => covered.add(x));
            }
        }
    });

    // 2) Cobrir mintermos restantes (busca exata por menor número de termos e literais)
    const remainingMinterms = minterms.filter(m => !covered.has(m));
    if (remainingMinterms.length > 0) {
        const candidates = primeImplicants.filter(pi =>
            !selected.includes(pi) && pi.minterms.some(m => remainingMinterms.includes(m))
        );

        let bestExtra = null;
        const countLiterals = (pis) => pis.reduce((acc, pi) => acc + pi.pattern.replace(/-/g, '').length, 0);

        const search = (idx, chosen, covSet) => {
            if (bestExtra && chosen.length > bestExtra.length) return;
            if (remainingMinterms.every(m => covSet.has(m))) {
                if (!bestExtra || chosen.length < bestExtra.length ||
                    (chosen.length === bestExtra.length && countLiterals(chosen) < countLiterals(bestExtra))) {
                    bestExtra = [...chosen];
                }
                return;
            }
            if (idx >= candidates.length) return;

            const pi = candidates[idx];
            const nextCov = new Set(covSet);
            pi.minterms.forEach(m => nextCov.add(m));
            chosen.push(pi);
            search(idx + 1, chosen, nextCov);
            chosen.pop();

            search(idx + 1, chosen, covSet);
        };

        search(0, [], new Set());
        if (bestExtra) selected.push(...bestExtra);
    }

    return selected;
}

function formatPatternHTML(pattern, varNames) {
    if (pattern.replace(/-/g, '').length === 0) return '1';
    const parts = [];
    for (let i = 0; i < pattern.length; i++) {
        const ch = pattern[i];
        if (ch === '-') continue;
        const v = varNames[i] || `I${i}`;
        if (ch === '0') {
            parts.push(`<span class="inline-block border-t border-current leading-none pt-[1px]">${v}</span>`);
        } else {
            parts.push(`<span>${v}</span>`);
        }
    }
    return parts.join('<span class="opacity-60 mx-[1px]">·</span>');
}

function buildCanonicalHTML(minterms, varNames) {
    if (minterms.length === 0) return '0';
    const n = varNames.length;
    if (minterms.length === (1 << n)) return '1';
    return minterms.map(m => formatPatternHTML(toBin(m, n), varNames)).join(' <span class="opacity-70">+</span> ');
}

/**
 * Aplica uma combinação de entradas ao clicar numa célula do Mapa de Karnaugh.
 */
function applyMintermToCircuit(minterm, inputs) {
    if (!state.simulator) return;
    if (!state.isInteractive) toggleInteractiveMode();

    const map = new Map();
    const n = inputs.length;
    for (let i = 0; i < n; i++) {
        const bit = (minterm >> (n - 1 - i)) & 1;
        map.set(inputs[i].id, bit);
    }

    if (state.isSlowMo) {
        startSlowMoPropagation(() => state.simulator.setInputValuesStep0(map));
    } else {
        state.simulator.setInputValues(map);
        renderActiveCircuit(false);
        recordTimingSample(false);
        renderTruthTable();
    }
}

/**
 * Constrói a grelha HTML do Mapa de Karnaugh (2, 3 ou 4 variáveis em Código Gray).
 */
function buildKMapHTML(inputs, minterms, implicants) {
    const n = inputs.length;
    if (n < 2 || n > 4) {
        return `<div class="text-xs text-gray-500 py-4 text-center border border-dashed border-gray-300 rounded">
            O Mapa de Karnaugh está disponível para circuitos combinatórios com <strong>2, 3 ou 4 entradas</strong> (este circuito tem ${n}).
        </div>`;
    }

    const rowVars = n === 2 ? [inputs[0].label] : (n === 3 ? [inputs[0].label] : [inputs[0].label, inputs[1].label]);
    const colVars = n === 2 ? [inputs[1].label] : (n === 3 ? [inputs[1].label, inputs[2].label] : [inputs[2].label, inputs[3].label]);

    const rowCodes = rowVars.length === 1 ? ['0', '1'] : ['00', '01', '11', '10'];
    const colCodes = colVars.length === 1 ? ['0', '1'] : ['00', '01', '11', '10'];

    const mintermSet = new Set(minterms);

    let html = `
        <div class="overflow-x-auto">
            <table class="mx-auto border-collapse font-mono-code text-xs select-none">
                <thead>
                    <tr>
                        <th class="px-3 py-2 border border-gray-300 bg-gray-100 text-[11px] font-semibold text-gray-700">
                            ${rowVars.join('')} \\ ${colVars.join('')}
                        </th>
                        ${colCodes.map(c => `<th class="px-4 py-2 border border-gray-300 bg-gray-50 text-gray-700 font-semibold">${c}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
    `;

    rowCodes.forEach((rc) => {
        html += `<tr>`;
        html += `<th class="px-3 py-2 border border-gray-300 bg-gray-50 text-gray-700 font-semibold">${rc}</th>`;

        colCodes.forEach((cc) => {
            const fullBin = rc + cc;
            const mIdx = parseInt(fullBin, 2);
            const val = mintermSet.has(mIdx) ? 1 : 0;

            // Descobrir a que grupos (implicantes primos) pertence esta célula
            const matchingGroups = [];
            implicants.forEach((pi, gIdx) => {
                if (patternCoversMinterm(pi.pattern, mIdx, n)) {
                    matchingGroups.push(gIdx);
                }
            });

            let cellStyle = '';
            let dotsHtml = '';
            if (matchingGroups.length > 0) {
                const primary = GROUP_PALETTE[matchingGroups[0] % GROUP_PALETTE.length];
                cellStyle = `background-color: ${primary.bg}; box-shadow: inset 0 0 0 2px ${primary.border};`;
                if (matchingGroups.length > 1) {
                    dotsHtml = `<div class="flex items-center justify-center gap-0.5 mt-0.5">` +
                        matchingGroups.map(gi => `<span class="w-1.5 h-1.5 rounded-full inline-block" style="background:${GROUP_PALETTE[gi % GROUP_PALETTE.length].border}"></span>`).join('') +
                        `</div>`;
                }
            }

            html += `
                <td data-minterm="${mIdx}" style="${cellStyle}"
                    class="kmap-cell relative w-14 h-12 border border-gray-300 text-center align-middle cursor-pointer hover:opacity-85 transition-opacity"
                    title="m${mIdx} (${fullBin}) — Clique para aplicar ao circuito">
                    <span class="absolute top-0.5 left-1 text-[9px] text-gray-400">m${mIdx}</span>
                    <div class="text-sm font-bold ${val ? 'text-gray-900' : 'text-gray-400'}">${val}</div>
                    ${dotsHtml}
                </td>
            `;
        });

        html += `</tr>`;
    });

    html += `</tbody></table></div>`;
    return html;
}

export function renderKarnaughModal() {
    const bodyEl = document.getElementById('kmap-modal-body');
    const subEl = document.getElementById('kmap-modal-subtitle');
    if (!bodyEl || !state.simulator) return;

    const tt = state.simulator.computeTruthTable();
    const circuitName = state.loadedCircuits[state.activeCircuitIndex]?.name || 'Circuito';
    if (subEl) subEl.textContent = `Análise algébrica e simplificação — ${circuitName}`;

    if (!tt.supported) {
        bodyEl.innerHTML = `<div class="p-4 border border-gray-200 rounded bg-gray-50 text-xs text-gray-600">${tt.reason}</div>`;
        return;
    }

    if (tt.isSequential) {
        bodyEl.innerHTML = `
            <div class="p-4 border border-gray-200 rounded bg-gray-50 space-y-2 text-xs text-gray-700">
                <div class="font-semibold text-gray-900">Circuito Sequencial (com realimentação / memória)</div>
                <p>Este circuito possui ciclos de realimentação (como um Latch ou Flip-Flop), pelo que a saída depende do estado anterior (<strong>Q<sub>old</sub></strong>). A simplificação booleana direta e o Mapa de Karnaugh aplicam-se a circuitos <strong>combinatórios</strong>.</p>
            </div>
        `;
        return;
    }

    if (tt.inputs.length > 4) {
        bodyEl.innerHTML = `
            <div class="p-4 border border-gray-200 rounded bg-gray-50 text-xs text-gray-700">
                Este circuito tem <strong>${tt.inputs.length} entradas</strong>. O Mapa de Karnaugh e a simplificação automática suportam até <strong>4 entradas</strong>.
            </div>
        `;
        return;
    }

    if (activeOutputIndex >= tt.outputs.length) activeOutputIndex = 0;
    const outPin = tt.outputs[activeOutputIndex];
    const varNames = tt.inputs.map(p => p.label);

    const minterms = [];
    tt.rows.forEach((row, idx) => {
        if (row.outVals[activeOutputIndex] === 1) minterms.push(idx);
    });

    const implicants = solveQuineMcCluskey(minterms, tt.inputs.length);
    const canonicalHTML = buildCanonicalHTML(minterms, varNames);

    // Expressão simplificada com cores correspondentes aos grupos do K-Map
    let simplifiedHTML = '0';
    if (implicants.length > 0) {
        simplifiedHTML = implicants.map((pi, idx) => {
            const col = GROUP_PALETTE[idx % GROUP_PALETTE.length];
            return `<span class="inline-flex items-center px-1.5 py-0.5 rounded font-semibold" style="background:${col.bg}; color:${col.text}; border:1px solid ${col.border};">${formatPatternHTML(pi.pattern, varNames)}</span>`;
        }).join(' <span class="opacity-70 font-bold mx-0.5">+</span> ');
    }

    // Seletor de saída (caso haja mais de 1 saída)
    let outTabsHTML = '';
    if (tt.outputs.length > 1) {
        outTabsHTML = `
            <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mr-1">Saída:</span>
                ${tt.outputs.map((o, idx) => `
                    <button data-out-idx="${idx}" class="kmap-out-btn px-2.5 py-1 rounded text-xs font-mono-code font-semibold ${idx === activeOutputIndex ? 'cad-btn-active' : 'cad-btn'}">
                        ${o.label}
                    </button>
                `).join('')}
            </div>
        `;
    }

    const mintermListStr = minterms.length > 0 ? `∑ m(${minterms.join(', ')})` : '∅ (sempre 0)';

    bodyEl.innerHTML = `
        <div class="space-y-4">
            ${outTabsHTML}

            <!-- Expressões Booleanas -->
            <div class="grid grid-cols-1 gap-3">
                <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                    <div class="flex items-center justify-between">
                        <span class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Expressão Simplificada (Mínima SOP)</span>
                        <span class="font-mono-code text-[10px] text-gray-500">${mintermListStr}</span>
                    </div>
                    <div class="font-mono-code text-sm text-gray-900 flex items-center flex-wrap gap-1 pt-1">
                        <span class="font-bold mr-1">${outPin.label} =</span>
                        ${simplifiedHTML}
                    </div>
                </div>

                <div class="border border-gray-200 rounded p-3 bg-white space-y-1">
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Forma Canónica (Soma de Mintermos)</div>
                    <div class="font-mono-code text-xs text-gray-700 leading-relaxed break-words">
                        <strong>${outPin.label} =</strong> ${canonicalHTML}
                    </div>
                </div>
            </div>

            <!-- Mapa de Karnaugh -->
            <div class="border border-gray-200 rounded p-4 bg-white space-y-3">
                <div class="flex items-center justify-between">
                    <span class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Mapa de Karnaugh (Código Gray)</span>
                    <span class="text-[10px] text-gray-500">Clique numa célula para testar no circuito</span>
                </div>
                ${buildKMapHTML(tt.inputs, minterms, implicants)}
            </div>
        </div>
    `;

    // Ligar botões de seleção de saída
    bodyEl.querySelectorAll('.kmap-out-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            activeOutputIndex = parseInt(btn.dataset.outIdx, 10) || 0;
            renderKarnaughModal();
        });
    });

    // Ligar clique nas células do K-Map para aplicar ao circuito
    bodyEl.querySelectorAll('.kmap-cell').forEach((cell) => {
        cell.addEventListener('click', () => {
            const m = parseInt(cell.dataset.minterm, 10);
            if (!isNaN(m)) applyMintermToCircuit(m, tt.inputs);
        });
    });
}

export function openKarnaughModal() {
    activeOutputIndex = 0;
    renderKarnaughModal();
    document.getElementById('kmap-modal')?.classList.remove('hidden');
}

export function closeKarnaughModal() {
    document.getElementById('kmap-modal')?.classList.add('hidden');
}