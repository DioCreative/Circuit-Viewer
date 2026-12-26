import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { isSubcircuitComp, getGateCMOSInfo, getFacingRotationY } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { createWireSegment } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { buildDetailedCMOSGate } from './cmosView.js';
import { buildSubcircuitBlock, buildPinOrAux } from './blocks.js';
import { renderCompleteView } from './completeLayout.js';
import { fitCameraToCircuit } from './scene.js';
import { computeStats, updateStatsUI } from '../ui/stats.js';
import { showInspectorFor } from '../ui/inspector.js';
import { recordTimingSample } from '../ui/timingDiagram.js';
import { renderTruthTable } from '../ui/truthTable.js';
import { startSlowMoPropagation } from '../ui/slowMo.js';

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
        renderCompleteView(circuit);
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

        circuit.wires.forEach((w) => {
            const val = state.simulator ? state.simulator.getWireValue(w) : 0;
            addPt(w.from, val);
            addPt(w.to, val);
            const seg = createWireSegment(
                { x: w.from.x * SCALE, z: w.from.y * SCALE },
                { x: w.to.x * SCALE, z: w.to.y * SCALE },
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
            }
            compObj.position.set(comp.loc.x * SCALE, 0, comp.loc.y * SCALE);
            compObj.rotation.y = getFacingRotationY(comp.facing);
            state.circuitGroup.add(compObj);
        });
    }

    state.scene.add(state.circuitGroup);
    updateStatsUI(stats);

    if (autoFit) fitCameraToCircuit(true);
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
