import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { getGateInputOffsets, getGateTotalWidth } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { createTextSprite, addPolyline } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { buildDetailedCMOSGate } from './cmosView.js';
import { buildPinOrAux } from './blocks.js';

export function renderCompleteView(circuit) {
    if (!state.simulator) return;
    const isCMOS = state.completeSubMode === 'cmos';

    // 1. Construir grafo dirigido: Pinos de Entrada, Portas Expandidas e Pinos de Saída
    const nodes = [];
    const netToSource = new Map();

    state.simulator.flatPins.forEach((p) => {
        const isOut = p.comp.isOutput;
        const node = {
            id: p.fullId,
            kind: isOut ? 'outPin' : 'inPin',
            comp: p.comp,
            net: p.net,
            inNets: isOut ? [p.net] : [],
            outNet: isOut ? null : p.net,
            groupLabel: null,
            layer: 0,
            order: 0
        };
        nodes.push(node);
        if (!isOut) netToSource.set(p.net, node.id);
    });

    state.simulator.flatGates.forEach((g) => {
        const node = {
            id: g.fullId,
            kind: 'gate',
            comp: g.comp,
            inNets: g.inNets,
            outNet: g.outNet,
            groupLabel: g.groupLabel,
            layer: 1,
            order: 0
        };
        nodes.push(node);
        netToSource.set(g.outNet, node.id);
    });

    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const adjOut = new Map(nodes.map(n => [n.id, []]));
    const adjIn = new Map(nodes.map(n => [n.id, []]));
    const edges = [];

    nodes.forEach((dst) => {
        dst.inNets.forEach((net, pinIdx) => {
            const srcId = netToSource.get(net);
            if (srcId && nodeMap.has(srcId)) {
                adjOut.get(srcId).push(dst.id);
                adjIn.get(dst.id).push(srcId);
                edges.push({ srcId, dstId: dst.id, net, pinIdx });
            }
        });
    });

    // 2. Algoritmo de Tarjan (Componentes Fortemente Ligadas - SCC)
    // Agrupa ciclos de realimentação (ex: par NAND cruzado de um Latch) na MESMA camada!
    let tIndex = 0;
    const tIndices = new Map();
    const tLowlink = new Map();
    const tOnStack = new Set();
    const tStack = [];
    const sccList = [];
    const nodeToScc = new Map();

    function strongConnect(vId) {
        tIndices.set(vId, tIndex);
        tLowlink.set(vId, tIndex);
        tIndex++;
        tStack.push(vId);
        tOnStack.add(vId);

        const vNode = nodeMap.get(vId);
        if (vNode.kind === 'gate') {
            for (const wId of adjOut.get(vId)) {
                const wNode = nodeMap.get(wId);
                if (wNode.kind !== 'gate') continue;
                if (!tIndices.has(wId)) {
                    strongConnect(wId);
                    tLowlink.set(vId, Math.min(tLowlink.get(vId), tLowlink.get(wId)));
                } else if (tOnStack.has(wId)) {
                    tLowlink.set(vId, Math.min(tLowlink.get(vId), tIndices.get(wId)));
                }
            }
        }

        if (tLowlink.get(vId) === tIndices.get(vId)) {
            const sccId = sccList.length;
            const members = [];
            let wId;
            do {
                wId = tStack.pop();
                tOnStack.delete(wId);
                nodeToScc.set(wId, sccId);
                members.push(wId);
            } while (wId !== vId);
            sccList.push(members);
        }
    }

    nodes.forEach((n) => {
        if (n.kind === 'gate' && !tIndices.has(n.id)) strongConnect(n.id);
    });

    // 3. Atribuição de Camadas por Caminho Mais Longo no Grafo Condensado (DAG)
    const sccLayerMemo = new Map();
    function getSccLayer(sccId) {
        if (sccLayerMemo.has(sccId)) return sccLayerMemo.get(sccId);
        let maxPred = 0;
        for (const mId of sccList[sccId]) {
            for (const pId of adjIn.get(mId)) {
                const pNode = nodeMap.get(pId);
                if (pNode.kind === 'inPin') {
                    maxPred = Math.max(maxPred, 0);
                } else if (pNode.kind === 'gate') {
                    const pScc = nodeToScc.get(pId);
                    if (pScc !== sccId) {
                        maxPred = Math.max(maxPred, getSccLayer(pScc));
                    }
                }
            }
        }
        const l = maxPred + 1;
        sccLayerMemo.set(sccId, l);
        return l;
    }

    let maxGateLayer = 1;
    nodes.forEach((n) => {
        if (n.kind === 'inPin') {
            n.layer = 0;
        } else if (n.kind === 'gate') {
            n.layer = getSccLayer(nodeToScc.get(n.id));
            maxGateLayer = Math.max(maxGateLayer, n.layer);
        }
    });
    nodes.forEach((n) => {
        if (n.kind === 'outPin') n.layer = maxGateLayer + 1;
    });

    // Agrupar nós por camada
    const totalLayers = maxGateLayer + 2;
    const layers = Array.from({ length: totalLayers }, () => []);
    nodes.forEach((n) => layers[n.layer].push(n));

    // Ordenação inicial preservando a ordem vertical original e agrupamento de sub-circuitos
    layers.forEach((list) => {
        list.sort((a, b) => (a.groupLabel || '').localeCompare(b.groupLabel || '') || a.comp.loc.y - b.comp.loc.y);
        list.forEach((n, idx) => { n.order = idx; });
    });

    // 4. Minimização de Cruzamentos — Heurística do Baricentro (Framework de Sugiyama)
    const orderByBarycenter = (layerIdx, neighborListFn) => {
        const list = layers[layerIdx];
        if (list.length <= 1) return;

        const scores = new Map();
        list.forEach((n) => {
            const neighs = neighborListFn(n).filter(id => {
                const nb = nodeMap.get(id);
                return nb && nb.layer !== n.layer;
            });
            if (neighs.length === 0) {
                scores.set(n.id, n.order);
            } else {
                const avg = neighs.reduce((acc, id) => acc + nodeMap.get(id).order, 0) / neighs.length;
                scores.set(n.id, avg);
            }
        });

        // Manter nós do mesmo sub-circuito juntos usando o baricentro médio do grupo
        const groupAvg = new Map();
        const groupBuckets = new Map();
        list.forEach((n) => {
            const g = n.groupLabel || `__single_${n.id}`;
            if (!groupBuckets.has(g)) groupBuckets.set(g, []);
            groupBuckets.get(g).push(scores.get(n.id));
        });
        groupBuckets.forEach((vals, g) => {
            groupAvg.set(g, vals.reduce((a, b) => a + b, 0) / vals.length);
        });

        list.sort((a, b) => {
            const ga = a.groupLabel || `__single_${a.id}`;
            const gb = b.groupLabel || `__single_${b.id}`;
            if (ga !== gb) {
                const diffG = groupAvg.get(ga) - groupAvg.get(gb);
                if (Math.abs(diffG) > 0.001) return diffG;
            }
            const diffN = scores.get(a.id) - scores.get(b.id);
            if (Math.abs(diffN) > 0.001) return diffN;
            return a.comp.loc.y - b.comp.loc.y;
        });
        list.forEach((n, idx) => { n.order = idx; });
    };

    for (let iter = 0; iter < 8; iter++) {
        for (let l = 1; l < totalLayers; l++) orderByBarycenter(l, n => adjIn.get(n.id));
        for (let l = totalLayers - 2; l >= 0; l--) orderByBarycenter(l, n => adjOut.get(n.id));
    }

    // 5. Atribuição de Coordenadas com Canais Verticais e Corredores Horizontais Garantidos
    const maxGateW = isCMOS ? 6.5 : 5.5;
    const gateHalfH = isCMOS ? 4.4 : 2.3;
    const colSpacing = isCMOS ? 15.5 : 11.5;
    const rowSpacing = isCMOS ? 12.6 : 7.2;

    layers.forEach((list, lIdx) => {
        const totalH = (list.length - 1) * rowSpacing;
        list.forEach((node, rIdx) => {
            node.x = lIdx * colSpacing;
            node.z = rIdx * rowSpacing - totalH / 2;
            const w = node.kind === 'gate' ? getGateTotalWidth(node.comp) * SCALE : 1.9;
            const hh = node.kind === 'gate' ? gateHalfH : 1.1;
            node.bounds = {
                minX: node.x - w,
                maxX: node.x,
                minZ: node.z - hh,
                maxZ: node.z + hh
            };
        });
    });

    // Alinhamento fino vertical para camadas com apenas 1 nó (alinha com a média dos vizinhos)
    layers.forEach((list, lIdx) => {
        if (list.length === 1 && lIdx > 0 && lIdx < totalLayers - 1) {
            const node = list[0];
            const neighIds = [...adjIn.get(node.id), ...adjOut.get(node.id)];
            if (neighIds.length > 0) {
                const targetZ = neighIds.reduce((acc, id) => acc + nodeMap.get(id).z, 0) / neighIds.length;
                node.z = targetZ;
                const hh = node.kind === 'gate' ? gateHalfH : 1.1;
                node.bounds.minZ = node.z - hh;
                node.bounds.maxZ = node.z + hh;
            }
        }
    });

    // 6. Desenhar Molduras Tracejadas por Sub-circuito
    const groupBounds = new Map();
    nodes.forEach((n) => {
        if (!n.groupLabel) return;
        const bPadX = 1.2, bPadZ = 1.1;
        const minX = n.bounds.minX - bPadX;
        const maxX = n.bounds.maxX + bPadX;
        const minZ = n.bounds.minZ - bPadZ;
        const maxZ = n.bounds.maxZ + bPadZ;
        if (!groupBounds.has(n.groupLabel)) {
            groupBounds.set(n.groupLabel, { minX, maxX, minZ, maxZ });
        } else {
            const b = groupBounds.get(n.groupLabel);
            b.minX = Math.min(b.minX, minX);
            b.maxX = Math.max(b.maxX, maxX);
            b.minZ = Math.min(b.minZ, minZ);
            b.maxZ = Math.max(b.maxZ, maxZ);
        }
    });

    groupBounds.forEach((b, label) => {
        const pts = [
            new THREE.Vector3(b.minX, 0.02, b.minZ),
            new THREE.Vector3(b.maxX, 0.02, b.minZ),
            new THREE.Vector3(b.maxX, 0.02, b.maxZ),
            new THREE.Vector3(b.minX, 0.02, b.maxZ),
            new THREE.Vector3(b.minX, 0.02, b.minZ)
        ];
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), MATS.subGroupBorder);
        line.computeLineDistances();
        line.renderOrder = 1;
        state.circuitGroup.add(line);

        const lbl = createTextSprite(`Sub-circuito: ${label}`, state.isDarkRender ? '#e5e7eb' : '#4b5563', 22, 0.85);
        lbl.position.set(b.minX + 3.4, 0.45, b.minZ - 0.55);
        lbl.renderOrder = 4;
        state.circuitGroup.add(lbl);
    });

    // 7. Renderizar Todos os Nós (Orientados a Este)
    nodes.forEach((n) => {
        let obj;
        if (n.kind === 'gate') {
            const cleanComp = { ...n.comp, facing: 'east' };
            obj = isCMOS ? buildDetailedCMOSGate(cleanComp, n.id) : buildSimpleGate(cleanComp, n.id);
        } else {
            const cleanComp = { ...n.comp, facing: n.kind === 'outPin' ? 'west' : 'east' };
            const val = state.simulator.getNetValue(n.net);
            obj = buildPinOrAux(cleanComp, val);
        }
        obj.position.set(n.x, 0, n.z);
        state.circuitGroup.add(obj);
    });

    // 8. Roteamento Ortogonal por Canais com Evitamento Matemático de Obstáculos
    // Cada canal vertical entre a camada L e L+1 ocupa [L*colSpacing + 1.0, (L+1)*colSpacing - maxGateW - 1.0]
    const vChannelUsed = new Map();
    const allocateVTrack = (chanLayer, netKey) => {
        if (!vChannelUsed.has(chanLayer)) vChannelUsed.set(chanLayer, new Map());
        const map = vChannelUsed.get(chanLayer);
        // Reutiliza a mesma pista vertical para fios da mesma rede (net) saindo do mesmo canal!
        if (map.has(netKey)) return map.get(netKey);
        const idx = map.size;
        const chanStart = chanLayer * colSpacing + 1.1;
        const chanEnd = (chanLayer + 1) * colSpacing - maxGateW - 1.1;
        const chanMid = (chanStart + chanEnd) / 2;
        const step = 0.55;
        // Distribui a partir do centro do canal: 0, +1, -1, +2, -2...
        const signedIdx = idx === 0 ? 0 : (idx % 2 === 1 ? Math.ceil(idx / 2) : -Math.ceil(idx / 2));
        const x = Math.max(chanStart, Math.min(chanEnd, chanMid + signedIdx * step));
        map.set(netKey, x);
        return x;
    };

    // Encontra um corredor horizontal Z 100% livre de colisões nas camadas [minL .. maxL]
    const hCorridorUsed = new Map();
    const findClearHorizontalZ = (preferredZ, minL, maxL, netKey) => {
        const margin = 0.75;
        const intervals = [];
        let globalMinZ = Infinity, globalMaxZ = -Infinity;

        for (let l = minL; l <= maxL; l++) {
            if (l < 0 || l >= totalLayers) continue;
            layers[l].forEach((n) => {
                const a = n.bounds.minZ - margin;
                const b = n.bounds.maxZ + margin;
                intervals.push([a, b]);
                if (a < globalMinZ) globalMinZ = a;
                if (b > globalMaxZ) globalMaxZ = b;
            });
        }

        if (intervals.length === 0) return preferredZ;

        // Unir intervalos ocupados
        intervals.sort((a, b) => a[0] - b[0]);
        const merged = [intervals[0]];
        for (let i = 1; i < intervals.length; i++) {
            const last = merged[merged.length - 1];
            if (intervals[i][0] <= last[1]) {
                last[1] = Math.max(last[1], intervals[i][1]);
            } else {
                merged.push(intervals[i]);
            }
        }

        // Se preferredZ já está fora de todos os intervalos ocupados, podemos usá-lo diretamente!
        const isClear = (z) => merged.every(([a, b]) => z < a || z > b);

        const candidates = [];
        if (isClear(preferredZ)) candidates.push({ z: preferredZ, key: `direct_${Math.round(preferredZ * 2)}` });

        // Corredores livres entre blocos (gaps)
        for (let i = 0; i < merged.length - 1; i++) {
            const gapMid = (merged[i][1] + merged[i + 1][0]) / 2;
            if (merged[i + 1][0] - merged[i][1] >= 0.4) {
                candidates.push({ z: gapMid, key: `gap_${Math.round(gapMid)}` });
            }
        }
        // Corredor superior e corredor inferior garantidos
        candidates.push({ z: globalMinZ - 1.2, key: 'top_bus' });
        candidates.push({ z: globalMaxZ + 1.2, key: 'bot_bus' });

        candidates.sort((a, b) => Math.abs(a.z - preferredZ) - Math.abs(b.z - preferredZ));
        const best = candidates[0];

        // Espaçamento de pistas dentro do mesmo corredor horizontal (estilo barramento PCB)
        if (!hCorridorUsed.has(best.key)) hCorridorUsed.set(best.key, new Map());
        const hMap = hCorridorUsed.get(best.key);
        if (hMap.has(netKey)) return hMap.get(netKey);
        const idx = hMap.size;
        const signedIdx = idx === 0 ? 0 : (idx % 2 === 1 ? Math.ceil(idx / 2) : -Math.ceil(idx / 2));
        const finalZ = best.z + signedIdx * 0.48;
        hMap.set(netKey, finalZ);
        return finalZ;
    };

    // Desenhar arestas ordenadas para consistência
    const fanoutCount = new Map();
    edges.forEach((e) => {
        fanoutCount.set(e.srcId, (fanoutCount.get(e.srcId) || 0) + 1);
    });

    edges.forEach((e) => {
        const src = nodeMap.get(e.srcId);
        const dst = nodeMap.get(e.dstId);
        const val = state.simulator.getNetValue(e.net);

        const offsets = dst.kind === 'gate'
            ? getGateInputOffsets(dst.comp).map(o => o * SCALE)
            : [0];
        const targetInX = dst.kind === 'gate'
            ? dst.x - getGateTotalWidth(dst.comp) * SCALE
            : dst.x - 1.85;

        const startPt = { x: src.x, z: src.z };
        const endPt = { x: targetInX, z: dst.z + (offsets[e.pinIdx] || 0) };

        let path;
        if (dst.layer === src.layer + 1) {
            // Caso A: Camadas adjacentes -> 1 pista vertical limpa no canal entre elas
            const vx = allocateVTrack(src.layer, `${e.net}_fwd_${src.layer}`);
            path = [
                startPt,
                { x: vx, z: startPt.z },
                { x: vx, z: endPt.z },
                endPt
            ];
        } else if (dst.layer > src.layer + 1) {
            // Caso B: Salta camadas -> entra no canal direito de src, usa corredor horizontal 100% livre
            // sobre/entre as camadas intermédias e desce pelo canal esquerdo de dst
            const vx1 = allocateVTrack(src.layer, `${e.net}_fwd_${src.layer}`);
            const vx2 = allocateVTrack(dst.layer - 1, `${e.net}_in_${dst.layer - 1}`);
            const prefZ = Math.abs(startPt.z - endPt.z) < 0.2 ? startPt.z : (startPt.z + endPt.z) / 2;
            const hz = findClearHorizontalZ(prefZ, src.layer + 1, dst.layer - 1, `${e.net}_skip`);
            path = [
                startPt,
                { x: vx1, z: startPt.z },
                { x: vx1, z: hz },
                { x: vx2, z: hz },
                { x: vx2, z: endPt.z },
                endPt
            ];
        } else {
            // Caso C: Realimentação / Mesma camada (ex: Latch D cruzado Q <-> Q')
            const vx1 = allocateVTrack(src.layer, `${e.net}_fb_out_${src.layer}`);
            const vx2 = allocateVTrack(Math.max(0, dst.layer - 1), `${e.net}_fb_in_${dst.layer}`);
            const minL = Math.min(src.layer, dst.layer);
            const maxL = Math.max(src.layer, dst.layer);
            const hz = findClearHorizontalZ((startPt.z + endPt.z) / 2, minL, maxL, `${e.net}_fb_${src.id}`);
            path = [
                startPt,
                { x: vx1, z: startPt.z },
                { x: vx1, z: hz },
                { x: vx2, z: hz },
                { x: vx2, z: endPt.z },
                endPt
            ];
        }

        addPolyline(state.circuitGroup, path, val, 0.08, 0.01, 1);

        // Ponto de junção visual quando a mesma rede se ramifica
        if (fanoutCount.get(e.srcId) > 1) {
            const jx = path[1].x;
            const jMesh = new THREE.Mesh(
                new THREE.SphereGeometry(getSignalRadius(val, 0.16), 10, 10),
                getSignalMat(val)
            );
            jMesh.position.set(jx, 0.02, startPt.z);
            jMesh.renderOrder = 1;
            state.circuitGroup.add(jMesh);
        }
    });
}
