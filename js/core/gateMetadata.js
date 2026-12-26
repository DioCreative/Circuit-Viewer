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
    if (info.isGate || ['Pin', 'Clock', 'Constant', 'LED', 'Probe', 'Tunnel'].includes(comp.name)) return false;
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

export function getFacingRotationY(facing) {
    switch (facing) {
        case 'north': return Math.PI / 2;
        case 'west':  return Math.PI;
        case 'south': return -Math.PI / 2;
        case 'east':
        default:      return 0;
    }
}
