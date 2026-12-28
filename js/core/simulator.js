import {
    getCircuitByName,
    isSubcircuitComp,
    getSubcircuitSpec,
    getGateCMOSInfo,
    getGateInputOffsets,
    getGateTotalWidth,
    getGateControlPinLocal,
    localToWorldLogisim
} from './gateMetadata.js';

export class CircuitSimulator {
    constructor(circuit) {
        this.circuit = circuit;
        this.parent = new Map();
        this.inputValues = new Map();
        this.gateOutputs = new Map();
        this.netValues = new Map();
        this.flatGates = [];      // All elementary gates across hierarchy
        this.flatPins = [];       // Top-level pins
        this.subInstances = [];   // Metadata for expanded sub-circuit groups
        this.compPinNets = new Map();
        this.lastChangedGates = new Set(); // Gates that switched in the most recent delta step
        this.pendingGates = new Set();     // Gates whose inputs demand an output change on the next delta step

        this.buildHierarchicalNetlist();
        this.initDefaultInputs();
        this.evaluate();
    }

    key(prefix, p) { return `${prefix}|${p.x},${p.y}`; }

    find(k) {
        if (!this.parent.has(k)) this.parent.set(k, k);
        let r = k;
        while (this.parent.get(r) !== r) r = this.parent.get(r);
        let curr = k;
        while (curr !== r) {
            const next = this.parent.get(curr);
            this.parent.set(curr, r);
            curr = next;
        }
        return r;
    }

    union(k1, k2) {
        const r1 = this.find(k1);
        const r2 = this.find(k2);
        if (r1 !== r2) this.parent.set(r1, r2);
    }

    pointOnSegment(p, a, b) {
        if (a.x === b.x && p.x === a.x) {
            return p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
        }
        if (a.y === b.y && p.y === a.y) {
            return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x);
        }
        return false;
    }

    buildScope(circ, prefix, depth = 0, groupLabel = null) {
        if (depth > 8) return;
        const allPoints = [];

        circ.wires.forEach((w) => {
            this.union(this.key(prefix, w.from), this.key(prefix, w.to));
            allPoints.push(w.from, w.to);
        });

        const tunnelsByLabel = new Map();
        circ.comps.forEach((comp) => {
            const info = getGateCMOSInfo(comp.name, comp.inputs);
            allPoints.push(comp.loc);
            this.find(this.key(prefix, comp.loc));

            if (info.isGate) {
                const totalW = getGateTotalWidth(comp);
                const offsets = getGateInputOffsets(comp);
                offsets.forEach((off) => {
                    const pt = localToWorldLogisim(comp.loc, comp.facing, -totalW, off);
                    allPoints.push(pt);
                    this.find(this.key(prefix, pt));
                });
                const ctrlLocal = getGateControlPinLocal(comp);
                if (ctrlLocal) {
                    const cPt = localToWorldLogisim(comp.loc, comp.facing, ctrlLocal.lx, ctrlLocal.ly);
                    allPoints.push(cPt);
                    this.find(this.key(prefix, cPt));
                }
            } else if (isSubcircuitComp(comp)) {
                const subCirc = getCircuitByName(comp.name, comp);
                const spec = getSubcircuitSpec(subCirc, comp);
                spec.inputs.forEach((pin) => {
                    const pt = localToWorldLogisim(comp.loc, comp.facing, pin.localX, pin.localY);
                    allPoints.push(pt);
                    this.find(this.key(prefix, pt));
                });
                spec.outputs.forEach((pin) => {
                    const pt = localToWorldLogisim(comp.loc, comp.facing, pin.localX, pin.localY);
                    allPoints.push(pt);
                    this.find(this.key(prefix, pt));
                });
            } else if (comp.name === 'Tunnel' && comp.label) {
                if (!tunnelsByLabel.has(comp.label)) tunnelsByLabel.set(comp.label, []);
                tunnelsByLabel.get(comp.label).push(this.key(prefix, comp.loc));
            }
        });

        tunnelsByLabel.forEach((keys) => {
            for (let i = 1; i < keys.length; i++) this.union(keys[0], keys[i]);
        });

        circ.wires.forEach((w) => {
            const kw = this.key(prefix, w.from);
            allPoints.forEach((pt) => {
                if (this.pointOnSegment(pt, w.from, w.to)) {
                    this.union(this.key(prefix, pt), kw);
                }
            });
        });

        // Recursively expand sub-circuits and connect their pins
        let subCounter = new Map();
        circ.comps.forEach((comp) => {
            const fullId = `${prefix}/${comp.id}`;
            const info = getGateCMOSInfo(comp.name, comp.inputs);

            if (isSubcircuitComp(comp)) {
                const subCirc = getCircuitByName(comp.name, comp);
                const spec = getSubcircuitSpec(subCirc, comp);
                const cnt = (subCounter.get(comp.name) || 0) + 1;
                subCounter.set(comp.name, cnt);
                const instLabel = `${comp.name} #${cnt}`;
                const subPrefix = `${prefix}/${comp.id}`;

                this.subInstances.push({
                    id: subPrefix,
                    name: comp.name,
                    label: instLabel,
                    parentPrefix: prefix
                });

                this.buildScope(subCirc, subPrefix, depth + 1, instLabel);

                // Connect parent ports to child internal Pin locations
                spec.inputs.forEach((pin) => {
                    const parentPt = localToWorldLogisim(comp.loc, comp.facing, pin.localX, pin.localY);
                    this.union(this.key(prefix, parentPt), this.key(subPrefix, pin.comp.loc));
                });
                spec.outputs.forEach((pin) => {
                    const parentPt = localToWorldLogisim(comp.loc, comp.facing, pin.localX, pin.localY);
                    this.union(this.key(prefix, parentPt), this.key(subPrefix, pin.comp.loc));
                });
            } else if (info.isGate) {
                const totalW = getGateTotalWidth(comp);
                const offsets = getGateInputOffsets(comp);
                const outKey = this.key(prefix, comp.loc);
                const inKeys = offsets.map(off => this.key(prefix, localToWorldLogisim(comp.loc, comp.facing, -totalW, off)));
                const ctrlLocal = getGateControlPinLocal(comp);
                if (ctrlLocal) {
                    inKeys.push(this.key(prefix, localToWorldLogisim(comp.loc, comp.facing, ctrlLocal.lx, ctrlLocal.ly)));
                }

                this.flatGates.push({
                    fullId,
                    comp,
                    prefix,
                    groupLabel,
                    outKey,
                    inKeys
                });
                if (depth === 0) {
                    this.compPinNets.set(comp.id, { outKey, inKeys });
                }
            } else if (depth === 0 && (comp.name === 'Pin' || comp.name === 'Clock' || comp.name === 'Constant' || comp.name === 'LED' || comp.name === 'Probe')) {
                const outKey = this.key(prefix, comp.loc);
                this.flatPins.push({ fullId, comp, outKey });
                this.compPinNets.set(comp.id, { outKey, inKeys: [] });
            }
        });
    }

    buildHierarchicalNetlist() {
        this.buildScope(this.circuit, 'root', 0, null);
        // Resolve final root nets for all flat gates and pins
        this.flatGates.forEach((g) => {
            g.outNet = this.find(g.outKey);
            g.inNets = g.inKeys.map(k => this.find(k));
        });
        this.flatPins.forEach((p) => {
            p.net = this.find(p.outKey);
        });
    }

    initDefaultInputs() {
        this.flatPins.forEach(({ comp }) => {
            if ((comp.name === 'Pin' && !comp.isOutput) || comp.name === 'Clock') {
                const isTristate = comp.name === 'Pin' && comp.attrs?.tristate !== 'false';
                const isLatchDefault = this.circuit.name.includes('Latch D') || this.circuit.name.includes('Registo');
                this.inputValues.set(comp.id, isTristate ? 'Z' : (isLatchDefault ? 1 : 0));
            } else if (comp.name === 'Constant') {
                const val = comp.attrs.value === '0x0' || comp.attrs.value === '0' ? 0 : 1;
                this.inputValues.set(comp.id, val);
            }
        });
    }

    nextInputValue(compId) {
        const pinEntry = this.flatPins.find(p => p.comp.id === compId);
        const comp = pinEntry?.comp;
        const isTristate = comp && comp.name === 'Pin' && !comp.isOutput && comp.attrs?.tristate !== 'false';
        const curr = this.inputValues.has(compId) ? this.inputValues.get(compId) : 0;

        if (isTristate) {
            if (curr === 0) return 1;
            if (curr === 1) return 'Z';
            return 0;
        }
        return curr === 1 ? 0 : 1;
    }

    toggleInput(compId) {
        this.inputValues.set(compId, this.nextInputValue(compId));
        this.evaluate();
    }

    setInputValues(valuesMap) {
        valuesMap.forEach((val, compId) => {
            this.inputValues.set(compId, val ? 1 : 0);
        });
        this.evaluate();
    }

    // Apply only input changes (t = 0Δ) without propagating through gates yet
    applyInputsOnly() {
        const nextNets = new Map();
        this.flatGates.forEach((g) => {
            if (this.gateOutputs.has(g.fullId)) {
                this.driveNet(nextNets, g.outNet, this.gateOutputs.get(g.fullId));
            }
        });
        this.flatPins.forEach(({ comp, net }) => {
            if ((comp.name === 'Pin' && !comp.isOutput) || comp.name === 'Clock' || comp.name === 'Constant') {
                this.driveNet(nextNets, net, this.inputValues.get(comp.id) || 0);
            }
        });
        this.netValues = nextNets;
        this.lastChangedGates.clear();
        this.computePendingGates();
        return this.pendingGates.size > 0;
    }

    toggleInputStep0(compId) {
        this.inputValues.set(compId, this.nextInputValue(compId));
        return this.applyInputsOnly();
    }

    setInputValuesStep0(valuesMap) {
        valuesMap.forEach((val, compId) => {
            this.inputValues.set(compId, val ? 1 : 0);
        });
        return this.applyInputsOnly();
    }

    // Identify which gates will change output on the next propagation cycle (1Δ)
    computePendingGates() {
        this.pendingGates.clear();
        this.flatGates.forEach((g) => {
            const ins = g.inNets.map(n => this.netValues.get(n) || 0);
            const expectedOut = this.evalGate(g.comp.name, ins);
            const currOut = this.gateOutputs.has(g.fullId) ? this.gateOutputs.get(g.fullId) : 0;
            if (expectedOut !== currOut) {
                this.pendingGates.add(g.fullId);
            }
        });
    }

    // Advance the simulation by exactly 1 unit gate propagation delay (1Δ) synchronously
    stepPropagate() {
        const snapshotNets = new Map(this.netValues);
        const updates = [];

        this.flatGates.forEach((g) => {
            const ins = g.inNets.map(n => snapshotNets.get(n) || 0);
            const newOut = this.evalGate(g.comp.name, ins);
            const oldOut = this.gateOutputs.has(g.fullId) ? this.gateOutputs.get(g.fullId) : 0;
            if (newOut !== oldOut) {
                updates.push({ g, newOut });
            }
        });

        this.lastChangedGates.clear();
        updates.forEach(({ g, newOut }) => {
            this.gateOutputs.set(g.fullId, newOut);
            this.lastChangedGates.add(g.fullId);
        });

        // Rebuild nets with the newly updated gate outputs
        const nextNets = new Map();
        this.flatGates.forEach((g) => {
            if (this.gateOutputs.has(g.fullId)) {
                this.driveNet(nextNets, g.outNet, this.gateOutputs.get(g.fullId));
            }
        });
        this.flatPins.forEach(({ comp, net }) => {
            if ((comp.name === 'Pin' && !comp.isOutput) || comp.name === 'Clock' || comp.name === 'Constant') {
                this.driveNet(nextNets, net, this.inputValues.get(comp.id) || 0);
            }
        });
        this.netValues = nextNets;
        this.computePendingGates();

        return {
            changedCount: updates.length,
            hasMore: this.pendingGates.size > 0
        };
    }

    getOrderedPins() {
        const inputs = this.flatPins
            .filter(p => (p.comp.name === 'Pin' && !p.comp.isOutput) || p.comp.name === 'Clock')
            .sort((a, b) => a.comp.loc.y - b.comp.loc.y || a.comp.loc.x - b.comp.loc.x)
            .map((p, i) => ({
                id: p.comp.id,
                label: p.comp.label || `I${i}`,
                net: p.net,
                isOutput: false
            }));
        const outputs = this.flatPins
            .filter(p => p.comp.isOutput)
            .sort((a, b) => a.comp.loc.y - b.comp.loc.y || a.comp.loc.x - b.comp.loc.x)
            .map((p, i) => ({
                id: p.comp.id,
                label: p.comp.label || `O${i}`,
                net: p.net,
                isOutput: true
            }));
        return { inputs, outputs };
    }


    /**
     * Calcula a profundidade lógica (caminho crítico em número de portas) do circuito.
     * Em circuitos sequenciais (com realimentação), quebra ciclos automaticamente durante o DFS
     * para devolver o maior caminho acíclico simples (em unidades de atraso Δ).
     */
    computeCriticalPath() {
        const totalGates = this.flatGates.length;
        if (totalGates === 0) {
            return { depth: 0, isSequential: false, pathNames: [], estDelayPs: 0, maxFreqGhz: null };
        }

        const netToGate = new Map();
        this.flatGates.forEach((g) => {
            if (g.outNet) netToGate.set(g.outNet, g);
        });

        const isSequential = this.hasFeedbackCycle();
        const memo = new Map();

        const dfsDepth = (gate, visiting) => {
            if (memo.has(gate.fullId)) return memo.get(gate.fullId);
            visiting.add(gate.fullId);

            let bestPrevDepth = 0;
            let bestPrevPath = [];

            for (const inNet of gate.inNets) {
                const srcGate = netToGate.get(inNet);
                if (!srcGate || visiting.has(srcGate.fullId)) continue;
                const res = dfsDepth(srcGate, visiting);
                if (res.depth > bestPrevDepth) {
                    bestPrevDepth = res.depth;
                    bestPrevPath = res.path;
                }
            }

            visiting.delete(gate.fullId);
            const result = {
                depth: bestPrevDepth + 1,
                path: [...bestPrevPath, gate.comp.name.replace(' Gate', '')]
            };
            // Só faz memoização fora de ciclos ativos para garantir exatidão
            if (visiting.size === 0 || !isSequential) {
                memo.set(gate.fullId, result);
            }
            return result;
        };

        let maxDepth = 0;
        let bestPath = [];
        for (const g of this.flatGates) {
            const res = dfsDepth(g, new Set());
            if (res.depth > maxDepth) {
                maxDepth = res.depth;
                bestPath = res.path;
            }
        }

        // Estimativa didática: ~35 ps por porta CMOS típica (ex: processo ~28-65nm)
        const estDelayPs = maxDepth * 35;
        const maxFreqGhz = estDelayPs > 0 ? +(1000 / estDelayPs).toFixed(2) : null;

        return {
            depth: maxDepth,
            isSequential,
            pathNames: bestPath,
            estDelayPs,
            maxFreqGhz
        };
    }

    hasFeedbackCycle() {
        const netToGate = new Map();
        this.flatGates.forEach(g => netToGate.set(g.outNet, g.fullId));
        const state = new Map(); // 0=unvisited, 1=visiting, 2=done

        const dfs = (gateId) => {
            state.set(gateId, 1);
            const g = this.flatGates.find(x => x.fullId === gateId);
            if (g) {
                for (const inNet of g.inNets) {
                    const srcId = netToGate.get(inNet);
                    if (!srcId) continue;
                    if (state.get(srcId) === 1) return true;
                    if (!state.get(srcId) && dfs(srcId)) return true;
                }
            }
            state.set(gateId, 2);
            return false;
        };

        for (const g of this.flatGates) {
            if (!state.get(g.fullId) && dfs(g.fullId)) return true;
        }
        return false;
    }

    computeTruthTable() {
        const { inputs, outputs } = this.getOrderedPins();
        if (inputs.length === 0 || outputs.length === 0) {
            return { supported: false, reason: 'O circuito precisa de pelo menos 1 entrada e 1 saída.' };
        }
        if (inputs.length > 5) {
            return { supported: false, reason: `Demasiadas entradas (${inputs.length}). A tabela automática suporta até 5 entradas (32 linhas).` };
        }

        const isSequential = this.hasFeedbackCycle();

        // Save live simulator state so we do not disturb the circuit
        const savedInputs = new Map(this.inputValues);
        const savedGates = new Map(this.gateOutputs);
        const savedNets = new Map(this.netValues);

        const totalRows = 1 << inputs.length;
        const rows = [];

        for (let mask = 0; mask < totalRows; mask++) {
            // Restore baseline gate state before evaluating each combination
            this.gateOutputs = new Map(savedGates);
            const inVals = [];
            for (let i = 0; i < inputs.length; i++) {
                const bit = (mask >> (inputs.length - 1 - i)) & 1;
                inVals.push(bit);
                this.inputValues.set(inputs[i].id, bit);
            }
            this.evaluate();
            const outVals = outputs.map(o => this.getNetValue(o.net));

            // Detect if each output depends on the previous state (Q_old)
            const dependsOnState = outputs.map(() => false);
            if (isSequential) {
                this.gateOutputs = new Map();
                this.flatGates.forEach(g => this.gateOutputs.set(g.fullId, 0));
                this.evaluate();
                const outFromZero = outputs.map(o => this.getNetValue(o.net));

                this.gateOutputs = new Map();
                this.flatGates.forEach(g => this.gateOutputs.set(g.fullId, 1));
                this.evaluate();
                const outFromOne = outputs.map(o => this.getNetValue(o.net));

                outputs.forEach((_, idx) => {
                    if (outFromZero[idx] !== outFromOne[idx]) {
                        dependsOnState[idx] = true;
                    }
                });
            }

            rows.push({ inVals, outVals, dependsOnState });
        }

        // Restore live simulator state
        this.inputValues = savedInputs;
        this.gateOutputs = savedGates;
        this.netValues = savedNets;

        return { supported: true, isSequential, inputs, outputs, rows };
    }

    driveNet(netsMap, net, val) {
        if (val === 'Z') {
            if (!netsMap.has(net)) netsMap.set(net, 'Z');
            return;
        }
        const prev = netsMap.get(net);
        if (prev === undefined || prev === 'Z') {
            netsMap.set(net, val);
        } else if (prev !== val) {
            netsMap.set(net, 'E'); // Conflito de barramento (0 e 1 ao mesmo tempo)
        }
    }

    toLogicBit(v) {
        return v === 1 ? 1 : 0;
    }

    evalGate(name, ins) {
        if (ins.length === 0) return 0;
        if (name === 'Controlled Buffer') {
            const dataVal = ins[0];
            const enVal = ins[1];
            if (enVal !== 1) return 'Z';
            if (dataVal === 'Z' || dataVal === 'E') return dataVal;
            return dataVal ? 1 : 0;
        }
        const bits = ins.map(v => this.toLogicBit(v));
        switch (name) {
            case 'NOT Gate':  return bits[0] ? 0 : 1;
            case 'Buffer':    return bits[0] ? 1 : 0;
            case 'AND Gate':  return bits.every(v => v === 1) ? 1 : 0;
            case 'NAND Gate': return bits.every(v => v === 1) ? 0 : 1;
            case 'OR Gate':   return bits.some(v => v === 1) ? 1 : 0;
            case 'NOR Gate':  return bits.some(v => v === 1) ? 0 : 1;
            case 'XOR Gate':  return (bits.reduce((a, b) => a + b, 0) % 2 === 1) ? 1 : 0;
            case 'XNOR Gate': return (bits.reduce((a, b) => a + b, 0) % 2 === 0) ? 1 : 0;
            default: return 0;
        }
    }

    evaluate() {
        for (let pass = 0; pass < 35; pass++) {
            const nextNets = new Map();

            this.flatPins.forEach(({ comp, net }) => {
                if ((comp.name === 'Pin' && !comp.isOutput) || comp.name === 'Clock' || comp.name === 'Constant') {
                    this.driveNet(nextNets, net, this.inputValues.get(comp.id) || 0);
                }
            });

            this.flatGates.forEach((g) => {
                if (this.gateOutputs.has(g.fullId)) {
                    this.driveNet(nextNets, g.outNet, this.gateOutputs.get(g.fullId));
                }
            });

            let changed = false;
            const resolvedNets = new Map();
            this.flatPins.forEach(({ comp, net }) => {
                if ((comp.name === 'Pin' && !comp.isOutput) || comp.name === 'Clock' || comp.name === 'Constant') {
                    this.driveNet(resolvedNets, net, this.inputValues.get(comp.id) || 0);
                }
            });

            this.flatGates.forEach((g) => {
                const ins = g.inNets.map(n => nextNets.has(n) ? nextNets.get(n) : 0);
                const newOut = this.evalGate(g.comp.name, ins);
                if (this.gateOutputs.get(g.fullId) !== newOut) {
                    this.gateOutputs.set(g.fullId, newOut);
                    changed = true;
                }
                this.driveNet(resolvedNets, g.outNet, newOut);
            });

            this.netValues = resolvedNets;
            if (!changed && pass > 0) break;
        }
        this.lastChangedGates.clear();
        this.pendingGates.clear();
    }

    getNetValue(net) {
        return this.netValues.get(net) || 0;
    }

    getWireValue(w) {
        return this.netValues.get(this.find(this.key('root', w.from))) || 0;
    }

    getPointValue(pt) {
        return this.netValues.get(this.find(this.key('root', pt))) || 0;
    }

    getGateState(compIdOrFullId) {
        const flat = this.flatGates.find(g => g.fullId === compIdOrFullId || g.fullId === `root/${compIdOrFullId}`);
        if (!flat) return { ins: [], out: 0 };
        return {
            ins: flat.inNets.map(n => this.netValues.get(n) || 0),
            out: this.netValues.get(flat.outNet) || 0
        };
    }
}