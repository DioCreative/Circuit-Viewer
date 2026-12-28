import { state } from '../state.js';

export function normalizeLibFilename(pathStr) {
    if (!pathStr) return '';
    return String(pathStr).split(/[\\/]/).pop().trim().toLowerCase();
}

export function getCircuitByName(name, comp = null, externalLibsMap = null) {
    const extMap = externalLibsMap || state.externalLibraries;
    if (comp && comp.externalLibFile) {
        if (!extMap) return null;
        const key = normalizeLibFilename(comp.externalLibFile);
        const entry = extMap.get(key);
        if (!entry || !entry.circuits) return null;
        return entry.circuits.find(c => c.name === name)
            || (name === 'main' && entry.circuits.length === 1 ? entry.circuits[0] : null);
    }
    return state.loadedCircuits.find(c => c.name === name) || null;
}

export function isMissingExternalSubcircuit(comp) {
    if (!comp || !comp.externalLibFile) return false;
    return !getCircuitByName(comp.name, comp);
}

export function isSubcircuitComp(comp) {
    if (!comp) return false;
    if (comp.externalLibFile) {
        return !!getCircuitByName(comp.name, comp);
    }
    if (comp.lib === undefined || comp.lib === null || comp.lib === '') {
        return !!getCircuitByName(comp.name, comp);
    }
    const info = getGateCMOSInfo(comp.name, comp.inputs);
    if (info.isGate || ['Pin', 'Clock', 'Constant', 'LED', 'Probe', 'Tunnel', 'Text'].includes(comp.name)) return false;
    return !!getCircuitByName(comp.name, comp);
}

export function getSubcircuitSpec(subCircuit, comp = null) {
    if (comp && comp.resolvedSubSpec) {
        return comp.resolvedSubSpec;
    }
    if (!subCircuit) {
        return { inputs: [], outputs: [], width: 30, height: 30, minY: -15, maxY: 15, pinSpacing: 10 };
    }
    const inputs = subCircuit.comps
        .filter(c => c.name === 'Pin' && !c.isOutput)
        .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);
    const outputs = subCircuit.comps
        .filter(c => c.name === 'Pin' && c.isOutput)
        .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);

    // Logisim 2.7.1 default DIP appearance: width 30, pinSpacing 10
    const maxPins = Math.max(inputs.length, outputs.length, 1);
    const width = 30;
    const pinSpacing = 10;
    const startInY = -Math.floor((Math.max(inputs.length, 1) - 1) / 2) * pinSpacing;
    const startOutY = -Math.floor((Math.max(outputs.length, 1) - 1) / 2) * pinSpacing;

    const inPins = inputs.map((p, i) => ({
        comp: p,
        label: p.label || `I${i}`,
        localX: -width,
        localY: startInY + i * pinSpacing
    }));
    const outPins = outputs.map((p, i) => ({
        comp: p,
        label: p.label || `O${i}`,
        localX: 0,
        localY: startOutY + i * pinSpacing
    }));

    const allY = [...inPins.map(p => p.localY), ...outPins.map(p => p.localY), 0];
    const minY = Math.min(...allY) - 10;
    const maxY = Math.max(...allY) + 10;
    const height = Math.max(30, maxY - minY);

    return { inputs: inPins, outputs: outPins, width, height, minY, maxY, pinSpacing };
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
        case 'Controlled Buffer':
            return {
                isGate: true, inputs: 2, pmos: 4, nmos: 4, label: 'Tri-State Buffer', topic: 'gates',
                topology: 'Inversor de entrada (A → ¬A), inversor de controlo (EN → ¬EN) e estágio de saída Tri-State em pilha (2 PMOS em série + 2 NMOS em série). Com EN = 0, ambas as redes entram em corte simultâneo, colocando a saída em Alta Impedância (Z).'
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
    if (comp.name === 'NOT Gate' || comp.name === 'Buffer' || comp.name === 'Controlled Buffer') return [0];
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
        case 'Buffer': return comp.attrs && comp.attrs.size ? s : 20;
        case 'Controlled Buffer': return comp.attrs && comp.attrs.size ? s : 20;
        case 'AND Gate': return s;
        case 'NAND Gate': return s + 10;
        case 'OR Gate': return s;
        case 'NOR Gate': return s + 10;
        case 'XOR Gate': return s + 10;
        case 'XNOR Gate': return s + 20;
        default: return 40;
    }
}


/**
 * Devolve as coordenadas locais (Logisim) do pino de controlo EN num Controlled Buffer.
 * No Logisim: control="right" (por defeito) coloca o pino em (-w/2, +10); control="left" em (-w/2, -10).
 */
export function getGateControlPinLocal(comp) {
    if (!comp || comp.name !== 'Controlled Buffer') return null;
    const w = getGateTotalWidth(comp);
    const isLeft = comp.attrs && comp.attrs.control === 'left';
    return { lx: -w / 2, ly: isLeft ? -10 : 10 };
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
        if (comp.name === 'NOT Gate' || comp.name === 'Buffer' || comp.name === 'Controlled Buffer') {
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
            comp.inputs = comp.name === 'Controlled Buffer' ? 2 : 1;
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

/**
 * FUNDAÇÃO COMUM PARA SUB-CIRCUITOS (Single Source of Truth):
 * Para cada instância de sub-circuito encontrada num circuito pai, determina
 * a largura real e as posições exatas (localX, localY) dos pinos de entrada e saída:
 *  1) Prioridade 1: tag <appear> (<circ-anchor> e <circ-port>) do ficheiro .circ
 *  2) Prioridade 2: deteção automática pelos fios reais ligados à instância no circuito pai
 *  3) Prioridade 3: padrão DIP do Logisim 2.7.1 (largura 30, espaçamento 10)
 */
export function resolveCircuitSubcircuits(circuits, externalLibraries = null) {
    if (!circuits || circuits.length === 0) return;
    const byName = new Map(circuits.map(c => [c.name, c]));
    const extMap = externalLibraries || state.externalLibraries;

    circuits.forEach((parentCirc) => {
        const wires = parentCirc.wires || [];
        const comps = parentCirc.comps || [];

        comps.forEach((comp) => {
            const info = getGateCMOSInfo(comp.name, comp.inputs);
            if (info.isGate || ['Pin', 'Clock', 'Constant', 'LED', 'Probe', 'Tunnel', 'Text'].includes(comp.name)) {
                return;
            }
            let subCirc = null;
            if (comp.externalLibFile && extMap) {
                const key = normalizeLibFilename(comp.externalLibFile);
                const entry = extMap.get(key);
                if (entry && entry.circuits) {
                    subCirc = entry.circuits.find(c => c.name === comp.name)
                        || (comp.name === 'main' && entry.circuits.length === 1 ? entry.circuits[0] : null);
                }
            } else {
                subCirc = byName.get(comp.name) || null;
            }
            if (!subCirc) return;

            const subInputs = subCirc.comps
                .filter(c => c.name === 'Pin' && !c.isOutput)
                .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);
            const subOutputs = subCirc.comps
                .filter(c => c.name === 'Pin' && c.isOutput)
                .sort((a, b) => a.loc.y - b.loc.y || a.loc.x - b.loc.x);

            // 1) PRIORIDADE MÁXIMA: tag <appear> explícita no XML do Logisim (quando o sub-circuito ainda não tem fios ligados)
            if (subCirc.appear && subCirc.appear.anchor && subCirc.appear.ports.length > 0) {
                const { anchor, ports, rect } = subCirc.appear;
                const inPins = [];
                const outPins = [];

                ports.forEach((p) => {
                    const lx = Math.round((p.x - anchor.x) / 10) * 10;
                    const ly = Math.round((p.y - anchor.y) / 10) * 10;
                    let matchedIn = null;
                    let matchedOut = null;
                    if (p.pinLoc) {
                        matchedIn = subInputs.find(c => c.loc.x === p.pinLoc.x && c.loc.y === p.pinLoc.y);
                        matchedOut = subOutputs.find(c => c.loc.x === p.pinLoc.x && c.loc.y === p.pinLoc.y);
                    }
                    if (matchedIn) {
                        inPins.push({ comp: matchedIn, label: matchedIn.label || `I${inPins.length}`, localX: lx, localY: ly });
                    } else if (matchedOut) {
                        outPins.push({ comp: matchedOut, label: matchedOut.label || `O${outPins.length}`, localX: lx, localY: ly });
                    }
                });

                if (inPins.length === subInputs.length && outPins.length === subOutputs.length) {
                    const allX = [...inPins.map(p => p.localX), ...outPins.map(p => p.localX), 0];
                    const allY = [...inPins.map(p => p.localY), ...outPins.map(p => p.localY), 0];
                    const width = rect ? Math.max(20, rect.width) : Math.max(30, Math.max(...allX) - Math.min(...allX));
                    const minY = rect ? (rect.y - anchor.y) : (Math.min(...allY) - 10);
                    const maxY = rect ? (rect.y + rect.height - anchor.y) : (Math.max(...allY) + 10);
                    comp.resolvedSubSpec = {
                        inputs: inPins,
                        outputs: outPins,
                        width,
                        height: Math.max(30, maxY - minY),
                        minY,
                        maxY,
                        pinSpacing: 10
                    };
                    return;
                }
            }

            // 2) Fallback: Deteção automática pelos fios reais no circuito pai
            //    Garante 100% de precisão elétrica e visual independentemente do <appear> ou versão do Logisim.
            const candidateWidths = [30, 60, 40, 50, 20, 70, 80];
            let bestMatch = null;

            const maxLocalY = Math.max(subInputs.length, subOutputs.length, 2) * 20 + 25;

            for (const wCand of candidateWidths) {
                const foundInY = [];
                const foundOutY = [];
                const addUnique = (arr, yVal) => {
                    const r = Math.round(yVal);
                    if (!arr.some(v => Math.abs(v - r) <= 2)) arr.push(r);
                };

                wires.forEach((w) => {
                    const pA = worldToLocalLogisim(comp.loc, comp.facing, w.from);
                    const pB = worldToLocalLogisim(comp.loc, comp.facing, w.to);
                    [[pA, pB], [pB, pA]].forEach(([pt, other]) => {
                        if (Math.abs(pt.ly) > maxLocalY) return; // <-- impede apanhar fios dos subcircuitos vizinhos
                        if (Math.abs(pt.lx + wCand) <= 2 && other.lx < pt.lx - 1 && Math.abs(other.ly - pt.ly) <= 2) {
                            addUnique(foundInY, pt.ly);
                        }
                        if (Math.abs(pt.lx) <= 2 && other.lx > pt.lx + 1 && Math.abs(other.ly - pt.ly) <= 2) {
                            addUnique(foundOutY, pt.ly);
                        }
                    });
                });

                foundInY.sort((a, b) => a - b);
                foundOutY.sort((a, b) => a - b);

                const inExact = foundInY.length === subInputs.length;
                const outExact = foundOutY.length === subOutputs.length;
                const score = (inExact ? 20 : foundInY.length * 2) + (outExact ? 20 : foundOutY.length * 2);

                if ((foundInY.length > 0 || foundOutY.length > 0) && (!bestMatch || score > bestMatch.score)) {
                    bestMatch = { width: wCand, foundInY, foundOutY, score };
                    if (inExact && outExact) break;
                }
            }

            if (bestMatch) {
                const { width, foundInY, foundOutY } = bestMatch;
                const pinSpacing = foundInY.length >= 2
                    ? Math.max(10, Math.round((foundInY[foundInY.length - 1] - foundInY[0]) / (foundInY.length - 1)))
                    : 10;

                const inPins = subInputs.map((p, i) => ({
                    comp: p,
                    label: p.label || `I${i}`,
                    localX: -width,
                    localY: foundInY[i] !== undefined ? foundInY[i] : ((foundInY[0] || 0) + i * pinSpacing)
                }));
                const outPins = subOutputs.map((p, i) => ({
                    comp: p,
                    label: p.label || `O${i}`,
                    localX: 0,
                    localY: foundOutY[i] !== undefined ? foundOutY[i] : (i * pinSpacing)
                }));

                const allY = [...inPins.map(p => p.localY), ...outPins.map(p => p.localY)];
                const minY = (allY.length ? Math.min(...allY) : -10) - 10;
                const maxY = (allY.length ? Math.max(...allY) : 10) + 10;
                comp.resolvedSubSpec = {
                    inputs: inPins,
                    outputs: outPins,
                    width,
                    height: Math.max(30, maxY - minY),
                    minY,
                    maxY,
                    pinSpacing
                };
                return;
            }

            // 3) Fallback padrão DIP Logisim 2.7.1
            comp.resolvedSubSpec = getSubcircuitSpec(subCirc, null);
        });
    });
}