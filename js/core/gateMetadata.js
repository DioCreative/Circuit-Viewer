import { state } from '../state.js';

export function getCircuitByName(name) {
    return state.loadedCircuits.find(c => c.name === name) || null;
}

export function isSubcircuitComp(comp) {
    if (!comp) return false;
    if (comp.lib === undefined || comp.lib === null || comp.lib === '') {
        return !!getCircuitByName(comp.name);
    }
    const info = getGateCMOSInfo(comp.name, comp.inputs);
    if (info.isGate || ['Pin', 'Clock', 'Constant', 'LED', 'Probe', 'Tunnel', 'Text'].includes(comp.name)) return false;
    return !!getCircuitByName(comp.name);
}

export function getSubcircuitSpec(subCircuit) {
    const inputs = subCircuit.comps
        .filter(c => c.name === 'Pin' && !c.isOutput)
        .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);
    const outputs = subCircuit.comps
        .filter(c => c.name === 'Pin' && c.isOutput)
        .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);

    const maxPins = Math.max(inputs.length, outputs.length, 1);
    const width = 60; // Logisim units
    const pinSpacing = 40;
    const height = Math.max(60, (maxPins - 1) * pinSpacing + 40);

    const inPins = inputs.map((p, i) => ({
        comp: p,
        label: p.label || `I${i}`,
        localX: -width,
        localY: i * pinSpacing
    }));
    const outPins = outputs.map((p, i) => ({
        comp: p,
        label: p.label || `O${i}`,
        localX: 0,
        localY: i * pinSpacing
    }));

    return { inputs: inPins, outputs: outPins, width, height, pinSpacing };
}

export function getGateCMOSInfo(name, inputs = 2) {
    const n = Math.max(1, inputs || 2);
    switch (name) {
        case 'NOT Gate':
            return {
                isGate: true, inputs: 1, pmos: 1, nmos: 1, label: 'NOT (Inversor)', topic: 'gates',
                topology: '1 PMOS (Pull-Up ligado a +3.3V) e 1 NMOS (Pull-Down ligado a GND). Quando a entrada é 0V, o PMOS conduz e a saída vai a +3.3V; quando é +3.3V, o NMOS conduz e a saída vai a 0V.'
            };
        case 'Buffer':
            return {
                isGate: true, inputs: 1, pmos: 2, nmos: 2, label: 'Buffer', topic: 'gates',
                topology: 'Dois inversores NOT em cascata (2 PMOS + 2 NMOS) para regenerar o nível lógico e aumentar a capacidade de corrente na saída.'
            };
        case 'NAND Gate':
            return {
                isGate: true, inputs: n, pmos: n, nmos: n, label: `NAND (${n} ent.)`, topic: 'gates',
                topology: `${n} PMOS em paralelo (basta 1 entrada a 0V para ligar a saída a +3.3V) e ${n} NMOS em série (todas as entradas têm de estar a +3.3V para descarregar a saída para GND).`
            };
        case 'NOR Gate':
            return {
                isGate: true, inputs: n, pmos: n, nmos: n, label: `NOR (${n} ent.)`, topic: 'gates',
                topology: `${n} PMOS em série (todas as entradas a 0V para ligar a +3.3V) e ${n} NMOS em paralelo (basta 1 entrada a +3.3V para ligar a saída a GND).`
            };
        case 'AND Gate':
            return {
                isGate: true, inputs: n, pmos: n + 1, nmos: n + 1, label: `AND (${n} ent.)`, topic: 'gates',
                topology: `Estágio NAND de ${n} entradas seguido de um inversor NOT complementar (${n + 1} PMOS e ${n + 1} NMOS).`
            };
        case 'OR Gate':
            return {
                isGate: true, inputs: n, pmos: n + 1, nmos: n + 1, label: `OR (${n} ent.)`, topic: 'gates',
                topology: `Estágio NOR de ${n} entradas seguido de um inversor NOT complementar (${n + 1} PMOS e ${n + 1} NMOS).`
            };
        case 'XOR Gate':
            return {
                isGate: true, inputs: n, pmos: 6, nmos: 6, label: `XOR (${n} ent.)`, topic: 'gates',
                topology: 'Rede CMOS estática complementar com entradas diretas e invertidas (6 PMOS + 6 NMOS = 12 transístores).'
            };
        case 'XNOR Gate':
            return {
                isGate: true, inputs: n, pmos: 6, nmos: 6, label: `XNOR (${n} ent.)`, topic: 'gates',
                topology: 'Rede CMOS estática complementar equivalente à XOR invertida (6 PMOS + 6 NMOS = 12 transístores).'
            };
        default:
            return { isGate: false, inputs: 0, pmos: 0, nmos: 0, label: name, topic: 'cmos', topology: '' };
    }
}

export function getGateInputOffsets(comp) {
    if (comp.resolvedInputOffsets && comp.resolvedInputOffsets.length > 0) {
        return comp.resolvedInputOffsets;
    }
    if (comp.name === 'NOT Gate' || comp.name === 'Buffer') return [0];
    const n = comp.inputs || 2;
    const size = comp.size || 50;
    if (n === 2) {
        const off = size <= 30 ? 10 : (size >= 70 ? 30 : 20);
        return [-off, off];
    }
    const offsets = [];
    const half = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
        let idx = i - half;
        if (n % 2 === 0 && idx >= 0) idx += 1;
        offsets.push(idx * 10);
    }
    return offsets;
}

export function getGateTotalWidth(comp) {
    if (typeof comp.resolvedTotalWidth === 'number') {
        return comp.resolvedTotalWidth;
    }
    const s = comp.size || 50;
    switch (comp.name) {
        case 'NOT Gate': return s;
        case 'Buffer': return s;
        case 'AND Gate': return s;
        case 'NAND Gate': return s + 10;
        case 'OR Gate': return s;
        case 'NOR Gate': return s + 10;
        case 'XOR Gate': return s + 10;
        case 'XNOR Gate': return s + 20;
        default: return 40;
    }
}

export function localToWorldLogisim(loc, facing, lx, ly) {
    switch (facing) {
        case 'west':  return { x: loc.x - lx, y: loc.y - ly };
        case 'north': return { x: loc.x + ly, y: loc.y - lx };
        case 'south': return { x: loc.x - ly, y: loc.y + lx };
        case 'east':
        default:      return { x: loc.x + lx, y: loc.y + ly };
    }
}

export function worldToLocalLogisim(loc, facing, pt) {
    const dx = pt.x - loc.x;
    const dy = pt.y - loc.y;
    switch (facing) {
        case 'west':  return { lx: -dx, ly: -dy };
        case 'north': return { lx: -dy, ly: dx };
        case 'south': return { lx: dy, ly: -dx };
        case 'east':
        default:      return { lx: dx, ly: dy };
    }
}

export function getFacingRotationY(facing) {
    switch (facing) {
        case 'north': return Math.PI / 2;
        case 'west':  return Math.PI;
        case 'south': return -Math.PI / 2;
        case 'east':
        default:      return 0;
    }
}

/**
 * FUNDAÇÃO COMUM (Single Source of Truth):
 * Analisa os fios e componentes reais de um circuito Logisim para determinar,
 * para cada porta lógica, os offsets exatos das entradas efetivamente ligadas
 * e a largura real da porta.
 *
 * Resolve automaticamente:
 * - Portas do Logisim 2.7.1 criadas com 5 entradas por defeito mas apenas 2 fios ligados
 *   em quaisquer posições (ex: -10/+10, -20/-10, -20/+20, etc.)
 * - Diferenças de tamanho (narrow=30, medium=50, wide=70) entre Logisim 2.7.1 e Logisim-evolution
 * - Sincronização 100% idêntica entre CircuitSimulator, Vista Detalhada (CMOS) e Vista Completa.
 */
export function resolveCircuitGates(circuit) {
    if (!circuit || !circuit.comps) return;
    const wires = circuit.wires || [];
    const comps = circuit.comps || [];

    comps.forEach((comp) => {
        const info = getGateCMOSInfo(comp.name, comp.inputs);
        if (!info.isGate) return;

        // Reset before resolving
        delete comp.resolvedInputOffsets;
        delete comp.resolvedTotalWidth;

        const baseW = getGateTotalWidth(comp);
        if (comp.name === 'NOT Gate' || comp.name === 'Buffer') {
            // Verificar se existe fio ligado a -baseW ou -baseW±10 (ex: NOT size 20 vs 30)
            const candidateWs = [baseW, baseW - 10, baseW + 10].filter(w => w >= 10);
            for (const wCand of candidateWs) {
                const hit = wires.some((w) => {
                    const pA = worldToLocalLogisim(comp.loc, comp.facing, w.from);
                    const pB = worldToLocalLogisim(comp.loc, comp.facing, w.to);
                    return (Math.abs(pA.lx + wCand) <= 2 && Math.abs(pA.ly) <= 2) ||
                           (Math.abs(pB.lx + wCand) <= 2 && Math.abs(pB.ly) <= 2);
                });
                if (hit) {
                    comp.resolvedTotalWidth = wCand;
                    break;
                }
            }
            comp.resolvedInputOffsets = [0];
            comp.inputs = 1;
            return;
        }

        const halfGateH = Math.max((comp.size || 50) / 2, (comp.inputs || 2) * 5) + 2;

        // Função auxiliar para procurar ligações reais numa dada largura candidata
        const findConnectionsAtWidth = (wCand) => {
            const horizHits = [];
            const fallbackHits = [];

            const addUnique = (arr, yVal) => {
                const rounded = Math.round(yVal);
                if (!arr.some(v => Math.abs(v - rounded) <= 2)) {
                    arr.push(rounded);
                }
            };

            wires.forEach((w) => {
                const pA = worldToLocalLogisim(comp.loc, comp.facing, w.from);
                const pB = worldToLocalLogisim(comp.loc, comp.facing, w.to);

                // 1) Fios horizontais que chegam pela esquerda exatamente à aresta -wCand
                [[pA, pB], [pB, pA]].forEach(([pt, other]) => {
                    const onLeftEdge = Math.abs(pt.lx + wCand) <= 2;
                    const withinHeight = Math.abs(pt.ly) <= halfGateH;
                    const fromLeft = other.lx < pt.lx - 1 && Math.abs(other.ly - pt.ly) <= 2;
                    if (onLeftEdge && withinHeight && fromLeft) {
                        addUnique(horizHits, pt.ly);
                    } else if (onLeftEdge && withinHeight && Math.abs(other.lx - pt.lx) <= 2) {
                        // Fio vertical que termina exatamente num pino da aresta esquerda
                        addUnique(fallbackHits, pt.ly);
                    }
                });

                // 2) Fio vertical contínuo que passa por cima da aresta esquerda (ex: curto-circuito entre entradas)
                // Apenas consideramos pontos da grelha de 10 em 10 se não houver fios horizontais suficientes
            });

            // 3) Outros componentes ligados diretamente sem fio (ex: Pin ou outra porta encostada à entrada)
            comps.forEach((other) => {
                if (other.id === comp.id || other.name === 'Text') return;
                const pt = worldToLocalLogisim(comp.loc, comp.facing, other.loc);
                if (Math.abs(pt.lx + wCand) <= 2 && Math.abs(pt.ly) <= halfGateH) {
                    addUnique(horizHits, pt.ly);
                }
            });

            const combined = [...horizHits];
            fallbackHits.forEach(y => addUnique(combined, y));
            combined.sort((a, b) => a - b);
            return combined;
        };

        // Tentar primeiro a largura padrão do Logisim; se não encontrar nada, testar ±10
        let chosenW = baseW;
        let detected = findConnectionsAtWidth(baseW);
        if (detected.length === 0) {
            for (const altW of [baseW - 10, baseW + 10]) {
                if (altW < 20) continue;
                const altDetected = findConnectionsAtWidth(altW);
                if (altDetected.length > 0) {
                    chosenW = altW;
                    detected = altDetected;
                    break;
                }
            }
        }

        comp.resolvedTotalWidth = chosenW;

        if (detected.length >= 2) {
            // Encontrámos as entradas reais efetivamente ligadas no ficheiro .circ!
            comp.resolvedInputOffsets = detected;
            comp.inputs = detected.length;
        } else if (detected.length === 1) {
            // Apenas 1 fio ligado numa porta multi-entrada: manter esse pino real + 1 pino simétrico
            const y0 = detected[0];
            const y1 = y0 === 0 ? 20 : -y0;
            comp.resolvedInputOffsets = [y0, y1].sort((a, b) => a - b);
            comp.inputs = 2;
        }
        // Se detected.length === 0 (porta isolada sem fios), mantém o comportamento por defeito de getGateInputOffsets
    });
}