import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { isSubcircuitComp, getGateCMOSInfo, getGateTotalWidth, getGateInputOffsets, getFacingRotationY } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { createWireSegment } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { buildDetailedCMOSGate, getDetailedGateBoxHeight } from './cmosView.js';
import { buildSubcircuitBlock, buildPinOrAux } from './blocks.js';
import { renderCompleteView } from './completeLayout.js';
import { fitCameraToCircuit } from './scene.js';
import { computeStats, updateStatsUI } from '../ui/stats.js';
import { showInspectorFor } from '../ui/inspector.js';
import { recordTimingSample } from '../ui/timingDiagram.js';
import { renderTruthTable } from '../ui/truthTable.js';
import { startSlowMoPropagation } from '../ui/slowMo.js';


/**
 * Calcula a caixa envolvente (bounding box) no plano XZ de uma porta na Vista Detalhada.
 */
function getDetailedGateWorldBox(comp, inOffsets) {
    const totalW = getGateTotalWidth(comp) * SCALE;
    const boxH = getDetailedGateBoxHeight(comp, inOffsets);
    const halfH = boxH / 2;
    const corners = [
        { lx: -totalW, lz: -halfH },
        { lx: 0,       lz: -halfH },
        { lx: 0,       lz:  halfH },
        { lx: -totalW, lz:  halfH }
    ];
    const rot = getFacingRotationY(comp.facing);
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const cx = comp.loc.x * SCALE;
    const cz = comp.loc.y * SCALE;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    corners.forEach(({ lx, lz }) => {
        const wx = cx + lx * cos + lz * sin;
        const wz = cz - lx * sin + lz * cos;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
    });
    return { minX, maxX, minZ, maxZ };
}

/**
 * Desvia automaticamente segmentos horizontais ou verticais que atravessem o interior
 * de uma caixa CMOS na Vista Detalhada, contornando-a pela aresta mais próxima.
 */
function detourWireAroundBoxes(p1, p2, boxes) {
    if (!boxes || boxes.length === 0) return [p1, p2];
    const pad = 0.38;
    const isHoriz = Math.abs(p1.z - p2.z) < 0.01;
    const isVert = Math.abs(p1.x - p2.x) < 0.01;

    if (isHoriz) {
        const z = p1.z;
        const xA = Math.min(p1.x, p2.x);
        const xB = Math.max(p1.x, p2.x);
        const hitting = boxes.filter(b =>
            z > b.minZ + 0.05 && z < b.maxZ - 0.05 &&
            xA < b.minX - 0.05 && xB > b.maxX + 0.05
        );
        if (hitting.length > 0) {
            const b = hitting[0];
            const distTop = Math.abs(z - (b.minZ - pad));
            const distBot = Math.abs(z - (b.maxZ + pad));
            const detourZ = distTop <= distBot ? (b.minZ - pad) : (b.maxZ + pad);
            const leftToRight = p1.x <= p2.x;
            const xEnter = leftToRight ? (b.minX - pad) : (b.maxX + pad);
            const xExit  = leftToRight ? (b.maxX + pad) : (b.minX - pad);
            return [
                p1,
                { x: xEnter, z },
                { x: xEnter, z: detourZ },
                { x: xExit,  z: detourZ },
                { x: xExit,  z },
                p2
            ];
        }
    } else if (isVert) {
        const x = p1.x;
        const zA = Math.min(p1.z, p2.z);
        const zB = Math.max(p1.z, p2.z);
        const hitting = boxes.filter(b =>
            x > b.minX + 0.05 && x < b.maxX - 0.05 &&
            zA < b.minZ - 0.05 && zB > b.maxZ + 0.05
        );
        if (hitting.length > 0) {
            const b = hitting[0];
            const distLeft  = Math.abs(x - (b.minX - pad));
            const distRight = Math.abs(x - (b.maxX + pad));
            const detourX = distLeft <= distRight ? (b.minX - pad) : (b.maxX + pad);
            const topToBot = p1.z <= p2.z;
            const zEnter = topToBot ? (b.minZ - pad) : (b.maxZ + pad);
            const zExit  = topToBot ? (b.maxZ + pad) : (b.minZ - pad);
            return [
                p1,
                { x, z: zEnter },
                { x: detourX, z: zEnter },
                { x: detourX, z: zExit },
                { x, z: zExit },
                p2
            ];
        }
    }
    return [p1, p2];
}

export function renderActiveCircuit(autoFit = false) {
    if (!state.loadedCircuits.length) return;
    const circuit = state.loadedCircuits[state.activeCircuitIndex];

    if (state.circuitGroup) state.scene.remove(state.circuitGroup);
    if (state.selectedHighlight) {
        state.scene.remove(state.selectedHighlight);
        state.selectedHighlight = null;
    }

    state.circuitGroup = new THREE.Group();
    state.clickableInputs = [];
    state.clickableTransistors = [];
    state.clickableGates = [];
    state.clickableWires = [];

    const stats = computeStats(circuit);
    const subBadge = document.getElementById('subcircuit-badge');
    if (stats.subcircuitCount > 0) subBadge.classList.remove('hidden');
    else subBadge.classList.add('hidden');

    if (state.currentViewMode === 'complete') {
        renderCompleteView(circuit, () => {
            if (autoFit) fitCameraToCircuit(true);
        });
    } else {
        // 1. Render External Wires + Junctions on Layer 1 (y = 0.01, renderOrder = 1)
        const pointInfo = new Map();
        const addPt = (p, val) => {
            const k = `${p.x},${p.y}`;
            const curr = pointInfo.get(k) || { p, count: 0, val: 0 };
            curr.count++;
            curr.val = curr.val || val;
            pointInfo.set(k, curr);
        };

        // Pré-calcular caixas CMOS na Vista Detalhada usando a fundação comum (getGateInputOffsets)
        const detailedBoxes = [];
        if (state.currentViewMode === 'detailed') {
            circuit.comps.forEach((comp) => {
                if (!isSubcircuitComp(comp) && getGateCMOSInfo(comp.name, comp.inputs).isGate) {
                    const offs = getGateInputOffsets(comp).map(o => o * SCALE);
                    detailedBoxes.push(getDetailedGateWorldBox(comp, offs));
                }
            });
        }

        circuit.wires.forEach((w) => {
            const val = state.simulator ? state.simulator.getWireValue(w) : 0;
            addPt(w.from, val);
            addPt(w.to, val);
            const p1 = { x: w.from.x * SCALE, z: w.from.y * SCALE };
            const p2 = { x: w.to.x * SCALE, z: w.to.y * SCALE };
            const pts = state.currentViewMode === 'detailed' ? detourWireAroundBoxes(p1, p2, detailedBoxes) : [p1, p2];
            for (let i = 0; i < pts.length - 1; i++) {
                const seg = createWireSegment(
                    pts[i],
                    pts[i + 1],
                    getSignalRadius(val, 0.085),
                    getSignalMat(val),
                    0.01,
                    1
                );
                if (seg) {
                    seg.userData = { kind: 'wire', wire: w, val };
                    state.clickableWires.push(seg);
                    state.circuitGroup.add(seg);
                }
            }
        });

        pointInfo.forEach((info) => {
            if (info.count >= 3) {
                const jMesh = new THREE.Mesh(
                    new THREE.SphereGeometry(getSignalRadius(info.val, 0.19), 12, 12),
                    getSignalMat(info.val)
                );
                jMesh.position.set(info.p.x * SCALE, 0.02, info.p.y * SCALE);
                jMesh.renderOrder = 1;
                state.circuitGroup.add(jMesh);
            }
        });

        // 2. Render Components
        circuit.comps.forEach((comp) => {
            let compObj;
            if (isSubcircuitComp(comp)) {
                compObj = buildSubcircuitBlock(comp);
            } else {
                const info = getGateCMOSInfo(comp.name, comp.inputs);
                compObj = info.isGate
                    ? (state.currentViewMode === 'simple' ? buildSimpleGate(comp) : buildDetailedCMOSGate(comp))
                    : buildPinOrAux(comp);
                // Centrar o circuito em (0, 0) para coincidir exatamente com a Vista Completa
                const box = new THREE.Box3().setFromObject(state.circuitGroup);
                if (!box.isEmpty()) {
                    const center = new THREE.Vector3();
                    box.getCenter(center);
                    state.circuitGroup.position.set(-center.x, 0, -center.z);
                }
            }
            compObj.position.set(comp.loc.x * SCALE, 0, comp.loc.y * SCALE);
            compObj.rotation.y = getFacingRotationY(comp.facing);
            state.circuitGroup.add(compObj);
        });
    }

    state.scene.add(state.circuitGroup);
    updateStatsUI(stats);

    if (autoFit && state.currentViewMode !== 'complete') fitCameraToCircuit(true);
}

export function updatePointer(e) {
    const rect = state.renderer.domElement.getBoundingClientRect();
    state.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    state.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

export function onCanvasHover(e) {
    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);
    if (state.isInteractive && state.raycaster.intersectObjects(state.clickableInputs, false).length > 0) {
        state.renderer.domElement.style.cursor = 'pointer';
        return;
    }
    if ((state.currentViewMode === 'detailed' || (state.currentViewMode === 'complete' && state.completeSubMode === 'cmos')) &&
        state.raycaster.intersectObjects(state.clickableTransistors, false).length > 0) {
        state.renderer.domElement.style.cursor = 'pointer';
        return;
    }
    state.renderer.domElement.style.cursor = 'grab';
}

export function onCanvasClick(e) {
    if (Math.hypot(e.clientX - state.pointerDownPos.x, e.clientY - state.pointerDownPos.y) > 5) return;

    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);

    // 1. If Interactive Mode is ON, toggle Input Pin (keep current sidebar tab active)
    if (state.isInteractive && state.simulator) {
        const inHits = state.raycaster.intersectObjects(state.clickableInputs, false);
        if (inHits.length > 0) {
            const comp = inHits[0].object.userData.comp;
            if (comp) {
                if (state.isSlowMo) {
                    startSlowMoPropagation(() => state.simulator.toggleInputStep0(comp.id));
                } else {
                    state.simulator.toggleInput(comp.id);
                    renderActiveCircuit(false);
                    recordTimingSample(false);
                    renderTruthTable();
                }
                showInspectorFor({ kind: 'pin', comp, isInput: true, val: state.simulator.getPointValue(comp.loc) }, false);
                return;
            }
        }
    }

    if (state.selectedHighlight) {
        state.scene.remove(state.selectedHighlight);
        state.selectedHighlight = null;
    }

    // 2. Check Individual Transistor Click (in Detailed View or Complete CMOS View)
    if (state.currentViewMode === 'detailed' || (state.currentViewMode === 'complete' && state.completeSubMode === 'cmos')) {
        const tHits = state.raycaster.intersectObjects(state.clickableTransistors, false);
        if (tHits.length > 0) {
            const hit = tHits[0].object;
            showInspectorFor(hit.userData);
            state.selectedHighlight = new THREE.Box3Helper(new THREE.Box3().setFromObject(hit), 0xdc2626);
            state.scene.add(state.selectedHighlight);
            return;
        }
    }

    // 3. Check Gate / Pin Click
    const gHits = state.raycaster.intersectObjects(state.clickableGates, false);
    if (gHits.length > 0) {
        const hit = gHits[0].object;
        showInspectorFor(hit.userData);
        state.selectedHighlight = new THREE.Box3Helper(new THREE.Box3().setFromObject(hit), 0x111827);
        state.scene.add(state.selectedHighlight);
        return;
    }

    // 4. Check Wire Click
    const wHits = state.raycaster.intersectObjects(state.clickableWires, false);
    if (wHits.length > 0) {
        const hit = wHits[0].object;
        showInspectorFor(hit.userData);
        return;
    }
}
