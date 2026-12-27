import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { getCircuitByName, getSubcircuitSpec } from '../core/gateMetadata.js';
import { MATS } from './materials.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite } from './primitives.js';
import { computeStats } from '../ui/stats.js';

export function buildSubcircuitBlock(comp) {
    const group = new THREE.Group();
    const subCirc = getCircuitByName(comp.name);
    const spec = getSubcircuitSpec(subCirc);
    const stats = computeStats(subCirc);

    const w = spec.width * SCALE;
    const h = spec.height * SCALE;
    const maxPinZ = Math.max(
        ...spec.inputs.map(p => p.localY),
        ...spec.outputs.map(p => p.localY),
        0
    ) * SCALE;
    const centerZ = maxPinZ / 2;

    const boxGeo = new THREE.BoxGeometry(w, 0.36, h);
    const boxMesh = new THREE.Mesh(boxGeo, MATS.subBlockFill);
    boxMesh.position.set(-w / 2, 0.18, centerZ);
    boxMesh.renderOrder = 2;
    boxMesh.userData = { kind: 'subcircuit', comp, subCirc, stats };
    state.clickableGates.push(boxMesh);
    group.add(boxMesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), MATS.gateOutline);
    edges.position.copy(boxMesh.position);
    edges.renderOrder = 2;
    group.add(edges);

    const theme = getActiveTheme();
    const title = createTextSprite(comp.name, theme.textPrimary, 26, 0.95);
    title.position.set(-w / 2, 0.55, centerZ - 0.55);
    title.renderOrder = 4;
    group.add(title);

    const subInfo = createTextSprite(`${stats.totalGates}P · ${stats.totalTransistors}T`, theme.textSecondary, 20, 0.68);
    subInfo.position.set(-w / 2, 0.55, centerZ + 0.55);
    subInfo.renderOrder = 4;
    group.add(subInfo);

    // Pin labels on left (inputs) and right (outputs)
    spec.inputs.forEach((p) => {
        const lbl = createTextSprite(p.label, theme.textPrimary, 18, 0.55);
        lbl.position.set(-w + 0.65, 0.55, p.localY * SCALE);
        lbl.renderOrder = 4;
        group.add(lbl);
    });
    spec.outputs.forEach((p) => {
        const lbl = createTextSprite(p.label, theme.textPrimary, 18, 0.55);
        lbl.position.set(-0.65, 0.55, p.localY * SCALE);
        lbl.renderOrder = 4;
        group.add(lbl);
    });

    return group;
}

export function buildPinOrAux(comp, overrideVal = null) {
    const group = new THREE.Group();

    // Objetos de anotação de texto do Logisim (ex: "A^B", "A^B^C") -> apenas texto, sem botão
    if (comp.name === 'Text') {
        const textVal = (comp.attrs && comp.attrs.text) || comp.label || '';
        if (textVal) {
            const txtColor = getActiveTheme().textPrimary;
            const sprite = createTextSprite(textVal, txtColor, 32, 1.05);
            sprite.position.set(0, 0.35, 0);
            sprite.renderOrder = 4;
            group.add(sprite);
        }
        return group;
    }
    const isOut = comp.isOutput;
    const isInput = (comp.name === 'Pin' && !isOut) || comp.name === 'Clock';
    const val = overrideVal !== null ? overrideVal : (state.simulator ? state.simulator.getPointValue(comp.loc) : 0);
    const isHigh = state.isInteractive && val === 1;

    if (isOut) {
        const cylGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.32, 24);
        const cyl = new THREE.Mesh(cylGeo, MATS.pinBoxFill);
        cyl.position.set(-0.95, 0.16, 0);
        cyl.userData = { kind: 'pin', comp, isOutput: true, val };
        state.clickableGates.push(cyl);
        group.add(cyl);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cylGeo, 35), isHigh ? MATS.pinBorderHi : MATS.pinBorder);
        edges.position.copy(cyl.position);
        group.add(edges);
    } else {
        const boxGeo = new THREE.BoxGeometry(1.85, 0.34, 1.85);
        const box = new THREE.Mesh(boxGeo, MATS.pinBoxFill);
        box.position.set(-0.925, 0.17, 0);
        box.userData = { kind: 'pin', comp, isInput, val };
        if (isInput) state.clickableInputs.push(box);
        state.clickableGates.push(box);
        group.add(box);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), isHigh ? MATS.pinBorderHi : MATS.pinBorder);
        edges.position.copy(box.position);
        group.add(edges);
    }

    const valStr = state.isInteractive ? String(val) : (isOut ? '0' : '1');
    const theme = getActiveTheme();
    const valSprite = createTextSprite(valStr, isHigh ? theme.textHigh : theme.textPrimary, 40, 1.05);
    valSprite.position.set(-0.95, 0.55, 0);
    group.add(valSprite);

    if (comp.label) {
        const lbl = createTextSprite(comp.label, theme.textPrimary, 30, 1.05);
        lbl.position.set(-0.95, 0.55, -1.55);
        group.add(lbl);
    }

    return group;
}