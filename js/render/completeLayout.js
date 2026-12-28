import * as THREE from 'three';
import ELK from 'elkjs/lib/elk.bundled.js';
import { state, SCALE } from '../state.js';
import { getGateInputOffsets, getGateTotalWidth } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite, addPolyline } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { buildDetailedCMOSGate, getDetailedGateBoxHeight } from './cmosView.js';
import { buildPinOrAux } from './blocks.js';
import { showCircuitStatusBanner, hideCircuitStatusBanner } from '../ui/controls.js';

const elk = new ELK();
const ELK_SCALE = 10; // 1 unidade Three.js = 10 unidades ELK (precisão ótima para roteamento ortogonal)

// Cache do layout calculado pelo ELK para que cliques interativos, Câmara Lenta
// e Exportação (tema escuro) renderizem de forma 100% síncrona e instantânea.
let cachedLayoutKey = null;
let cachedElkGraph = null;
let activeLayoutToken = 0;

function addFlatJunctionDot(group, x, z, val, baseR = 0.14) {
    const r = getSignalRadius(val, baseR);
    const geo = new THREE.CylinderGeometry(r, r, 0.032, 14);
    const mesh = new THREE.Mesh(geo, getSignalMat(val));
    mesh.position.set(x, 0.015, z);
    mesh.renderOrder = 2;
    group.add(mesh);
}

/**
 * Desenha os nós, molduras de sub-circuitos e fios ortogonais a partir do grafo
 * já calculado pelo Eclipse Layout Kernel (ELK).
 */
function drawElkLayout(laidOutGraph, nodeMetaMap, edgesMeta, isCMOS, targetGroup) {
    const offsetX = (laidOutGraph.width || 0) / 2;
    const offsetZ = (laidOutGraph.height || 0) / 2;
    const toThreeX = (ex) => (ex - offsetX) / ELK_SCALE;
    const toThreeZ = (ey) => (ey - offsetZ) / ELK_SCALE;

    const groupBounds = new Map();

    // 1. Renderizar todos os nós (incluindo grupos compostos de sub-circuitos) nas posições exatas do ELK
    const renderNodeRecursive = (elkNode, parentX = 0, parentY = 0) => {
        const absX = parentX + (elkNode.x || 0);
        const absY = parentY + (elkNode.y || 0);

        if (elkNode._isSubGroup) {
            groupBounds.set(elkNode._groupLabel, {
                minX: toThreeX(absX),
                maxX: toThreeX(absX + elkNode.width),
                minZ: toThreeZ(absY),
                maxZ: toThreeZ(absY + elkNode.height)
            });
            (elkNode.children || []).forEach(child => renderNodeRecursive(child, absX, absY));
            return;
        }

        const meta = nodeMetaMap.get(elkNode.id);
        if (!meta) return;

        // No nosso motor Three.js, a origem (0,0) de portas/pinos está na aresta DIREITA centrada em Z
        const rightX = toThreeX(absX + elkNode.width);
        const centerZ = toThreeZ(absY + elkNode.height / 2);

        let obj;
        if (meta.kind === 'gate') {
            const cleanComp = { ...meta.comp, facing: 'east' };
            obj = isCMOS ? buildDetailedCMOSGate(cleanComp, meta.id) : buildSimpleGate(cleanComp, meta.id);
        } else {
            const cleanComp = { ...meta.comp, facing: meta.kind === 'outPin' ? 'west' : 'east' };
            const val = state.simulator.getNetValue(meta.net);
            obj = buildPinOrAux(cleanComp, val);
        }
        obj.position.set(rightX, 0, centerZ);
        targetGroup.add(obj);
    };

    (laidOutGraph.children || []).forEach(node => renderNodeRecursive(node, 0, 0));

    // 2. Desenhar molduras tracejadas por sub-circuito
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
        targetGroup.add(line);

        const lbl = createTextSprite(`Sub-circuito: ${label}`, getActiveTheme().textPrimary, 22, 0.85);
        lbl.position.set(b.minX + 3.4, 0.45, b.minZ - 0.55);
        lbl.renderOrder = 4;
        targetGroup.add(lbl);
    });

    // 3. Desenhar todas as ligações ortogonais roteadas pelo ELK + pontos de junção
    const edgeMetaById = new Map(edgesMeta.map(e => [e.id, e]));
    const junctionPoints = new Map();

    (laidOutGraph.edges || []).forEach((elkEdge) => {
        const eMeta = edgeMetaById.get(elkEdge.id);
        if (!eMeta || !elkEdge.sections) return;
        const val = state.simulator.getNetValue(eMeta.net);

        elkEdge.sections.forEach((sec) => {
            const pts = [];
            if (sec.startPoint) pts.push({ x: toThreeX(sec.startPoint.x), z: toThreeZ(sec.startPoint.y) });
            if (sec.bendPoints) {
                sec.bendPoints.forEach((bp) => pts.push({ x: toThreeX(bp.x), z: toThreeZ(bp.y) }));
            }
            if (sec.endPoint) pts.push({ x: toThreeX(sec.endPoint.x), z: toThreeZ(sec.endPoint.y) });

            if (pts.length >= 2) {
                addPolyline(targetGroup, pts, val, 0.08, 0.01, 1);

                // Registar pontos de junção (onde vários fios da mesma rede se separam)
                if (elkEdge.junctionPoints) {
                    elkEdge.junctionPoints.forEach((jp) => {
                        const jx = toThreeX(jp.x);
                        const jz = toThreeZ(jp.y);
                        const k = `${Math.round(jx * 10)}_${Math.round(jz * 10)}`;
                        if (!junctionPoints.has(k)) junctionPoints.set(k, { x: jx, z: jz, val });
                    });
                }
            }
        });
    });

    junctionPoints.forEach(({ x, z, val }) => {
        addFlatJunctionDot(targetGroup, x, z, val);
    });

    targetGroup.updateMatrixWorld(true);
}

/**
 * Vista Completa com Eclipse Layout Kernel (ELKjs):
 * Usa Network Simplex, Brandes-Köpf, Port-Aware Ordering e Orthogonal Edge Routing.
 */
export function renderCompleteView(circuit, onLayoutReady = null) {
    if (!state.simulator) return;
    const isCMOS = state.completeSubMode === 'cmos';

    if (state.simulator.flatGates.length > 36) {
        showCircuitStatusBanner(
            'Circuito de elevada densidade na Vista Completa',
            `Este circuito tem ${state.simulator.flatGates.length} portas expandidas. O auto-layout ortogonal fica mais legível na Vista Detalhada (CMOS) ou em módulos de 1–2 bits.`
        );
    } else {
        hideCircuitStatusBanner();
    }

    // 1. Preparar metadados dos nós (Entradas, Portas Expandidas, Saídas)
    const nodesMeta = [];
    const netToSource = new Map();

    state.simulator.flatPins.forEach((p) => {
        const isOut = p.comp.isOutput;
        const meta = {
            id: p.fullId,
            kind: isOut ? 'outPin' : 'inPin',
            comp: p.comp,
            net: p.net,
            inNets: isOut ? [p.net] : [],
            outNet: isOut ? null : p.net,
            groupLabel: null
        };
        nodesMeta.push(meta);
        if (!isOut) netToSource.set(p.net, meta.id);
    });

    state.simulator.flatGates.forEach((g) => {
        const meta = {
            id: g.fullId,
            kind: 'gate',
            comp: g.comp,
            inNets: g.inNets,
            outNet: g.outNet,
            groupLabel: g.groupLabel
        };
        nodesMeta.push(meta);
        netToSource.set(g.outNet, meta.id);
    });

    const nodeMetaMap = new Map(nodesMeta.map(n => [n.id, n]));
    const edgesMeta = [];
    let edgeIdx = 0;

    nodesMeta.forEach((dst) => {
        dst.inNets.forEach((net, pinIdx) => {
            const srcId = netToSource.get(net);
            if (srcId && nodeMetaMap.has(srcId)) {
                edgesMeta.push({
                    id: `e_${edgeIdx++}`,
                    srcId,
                    dstId: dst.id,
                    net,
                    pinIdx
                });
            }
        });
    });

    // Chave de cache baseada na estrutura topológica + modo CMOS/Portas
    const nodeSig = nodesMeta.map(n => n.id).join(',');
    const layoutKey = `${circuit.name}|${isCMOS ? 'cmos' : 'gates'}|${state.externalLibraries.size}|${nodeSig}|${edgesMeta.length}`;
    if (cachedLayoutKey === layoutKey && cachedElkGraph) {
        drawElkLayout(cachedElkGraph, nodeMetaMap, edgesMeta, isCMOS, state.circuitGroup);
        if (onLayoutReady) onLayoutReady();
        return;
    }

    // 2. Construir o grafo ELK com portas fixas (FIXED_POS) nas coordenadas exatas dos pinos
    const elkChildren = nodesMeta.map((n) => {
        const wThree = n.kind === 'gate' ? getGateTotalWidth(n.comp) * SCALE : 1.9;
        const hThree = n.kind === 'gate'
            ? (isCMOS ? getDetailedGateBoxHeight(n.comp) : 4.6)
            : 2.0;
        const wElk = Math.round(wThree * ELK_SCALE);
        const hElk = Math.round(hThree * ELK_SCALE);

        const ports = [];
        if (n.kind === 'gate') {
            const offs = getGateInputOffsets(n.comp).map(o => o * SCALE);
            n.inNets.forEach((_, idx) => {
                if (n.comp.name === 'Controlled Buffer' && idx === 1) {
                    ports.push({
                        id: `${n.id}__in_${idx}`,
                        x: Math.round(wElk / 2),
                        y: hElk,
                        layoutOptions: { 'elk.port.side': 'SOUTH' }
                    });
                } else {
                    const oz = offs[idx] !== undefined ? offs[idx] : 0;
                    ports.push({
                        id: `${n.id}__in_${idx}`,
                        x: 0,
                        y: Math.round(hElk / 2 + oz * ELK_SCALE),
                        layoutOptions: { 'elk.port.side': 'WEST' }
                    });
                }
            });
            ports.push({
                id: `${n.id}__out`,
                x: wElk,
                y: Math.round(hElk / 2),
                layoutOptions: { 'elk.port.side': 'EAST' }
            });
        } else if (n.kind === 'inPin') {
            ports.push({
                id: `${n.id}__out`,
                x: wElk,
                y: Math.round(hElk / 2),
                layoutOptions: { 'elk.port.side': 'EAST' }
            });
        } else {
            ports.push({
                id: `${n.id}__in_0`,
                x: 0,
                y: Math.round(hElk / 2),
                layoutOptions: { 'elk.port.side': 'WEST' }
            });
        }

        const layoutOptions = {
            'elk.portConstraints': 'FIXED_POS'
        };
        if (n.kind === 'inPin') layoutOptions['elk.layered.layering.layerConstraint'] = 'FIRST';
        if (n.kind === 'outPin') layoutOptions['elk.layered.layering.layerConstraint'] = 'LAST';

        return {
            id: n.id,
            width: wElk,
            height: hElk,
            ports,
            layoutOptions
        };
    });

    const elkEdges = edgesMeta.map((e) => ({
        id: e.id,
        sources: [`${e.srcId}__out`],
        targets: [`${e.dstId}__in_${e.pinIdx}`]
    }));

    // Agrupar portas de cada sub-circuito em nós compostos do ELK para evitar sobreposições
    const topLevelChildren = [];
    const subGroupMap = new Map();
    elkChildren.forEach((child) => {
        const meta = nodeMetaMap.get(child.id);
        if (meta && meta.groupLabel) {
            if (!subGroupMap.has(meta.groupLabel)) {
                const grpNode = {
                    id: `grp_${subGroupMap.size}`,
                    _isSubGroup: true,
                    _groupLabel: meta.groupLabel,
                    layoutOptions: {
                        'elk.algorithm': 'layered',
                        'elk.direction': 'RIGHT',
                        'elk.padding': '[top=26,left=16,bottom=16,right=16]',
                        'elk.spacing.nodeNode': isCMOS ? '28' : '22',
                        'elk.layered.spacing.nodeNodeBetweenLayers': isCMOS ? '55' : '42'
                    },
                    children: []
                };
                subGroupMap.set(meta.groupLabel, grpNode);
                topLevelChildren.push(grpNode);
            }
            subGroupMap.get(meta.groupLabel).children.push(child);
        } else {
            topLevelChildren.push(child);
        }
    });

    const elkGraph = {
        id: 'root',
        layoutOptions: {
            'elk.algorithm': 'layered',
            'elk.direction': 'RIGHT',
            'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
            'elk.edgeRouting': 'ORTHOGONAL',
            'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
            'elk.layered.layering.strategy': 'NETWORK_SIMPLEX',
            'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
            'elk.layered.mergeEdges': 'false',
            'elk.layered.spacing.nodeNodeBetweenLayers': isCMOS ? '92' : '76',
            'elk.spacing.nodeNode': isCMOS ? '44' : '34',
            'elk.spacing.edgeNode': '22',
            'elk.spacing.edgeEdge': '20',
            'elk.layered.spacing.edgeNodeBetweenLayers': '22',
            'elk.layered.spacing.edgeEdgeBetweenLayers': '26'
        },
        children: topLevelChildren,
        edges: elkEdges
    };

    const targetGroup = state.circuitGroup;
    const myToken = ++activeLayoutToken;

    elk.layout(elkGraph).then((laidOut) => {
        if (myToken !== activeLayoutToken || state.circuitGroup !== targetGroup) return;
        cachedLayoutKey = layoutKey;
        cachedElkGraph = laidOut;
        drawElkLayout(laidOut, nodeMetaMap, edgesMeta, isCMOS, targetGroup);
        if (onLayoutReady) onLayoutReady();
    }).catch((err) => {
        console.error('Erro no motor de layout ELKjs:', err);
    });
}