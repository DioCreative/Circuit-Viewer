import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { MATS, getSignalMat } from './materials.js';
import { getGateTotalWidth, getGateControlPinLocal } from '../core/gateMetadata.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite, extrudeShapeXZ, createWireSegment } from './primitives.js';

export function buildSimpleGate(comp, gateFullId = null) {
    const group = new THREE.Group();
    const resolvedId = gateFullId || `root/${comp.id}`;
    const isSwitching = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.lastChangedGates.has(resolvedId);
    const isPending = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.pendingGates.has(resolvedId);
    const s = (comp.size || 50) * SCALE;
    const hasBubble = ['NAND Gate', 'NOR Gate', 'NOT Gate', 'XNOR Gate'].includes(comp.name);
    const bubbleR = 0.45;
    const bodyEndX = hasBubble ? -(bubbleR * 2) : 0;

    let shape = new THREE.Shape();
    if (comp.name === 'AND Gate' || comp.name === 'NAND Gate') {
        const h = s / 2, w = s, x0 = bodyEndX - w, xArc = bodyEndX - h;
        shape.moveTo(x0, -h);
        shape.lineTo(xArc, -h);
        shape.absarc(xArc, 0, h, -Math.PI / 2, Math.PI / 2, false);
        shape.lineTo(x0, h);
        shape.closePath();
    } else if (['OR Gate', 'NOR Gate', 'XOR Gate', 'XNOR Gate'].includes(comp.name)) {
        const h = s / 2, w = s, x0 = bodyEndX - w;
        shape.moveTo(x0, -h);
        shape.quadraticCurveTo(x0 + w * 0.65, -h, bodyEndX, 0);
        shape.quadraticCurveTo(x0 + w * 0.65, h, x0, h);
        shape.quadraticCurveTo(x0 + w * 0.28, 0, x0, -h);
        shape.closePath();
        if (comp.name === 'XOR Gate' || comp.name === 'XNOR Gate') {
            const pts = [];
            const xBack = x0 - 0.75;
            for (let t = 0; t <= 1; t += 0.1) {
                const y = -h + 2 * h * t;
                const curveX = xBack + (1 - Math.pow(2 * t - 1, 2)) * (w * 0.22);
                pts.push(new THREE.Vector3(curveX, 0.38, y));
            }
            group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), MATS.gateOutline));
        }
    } else if (comp.name === 'NOT Gate' || comp.name === 'Buffer' || comp.name === 'Controlled Buffer') {
        const w = (comp.name === 'NOT Gate' ? s - bubbleR * 2 : getGateTotalWidth(comp) * SCALE);
        const h = Math.max(0.95, w * 0.55);
        const x0 = bodyEndX - w;
        shape.moveTo(x0, -h);
        shape.lineTo(bodyEndX, 0);
        shape.lineTo(x0, h);
        shape.closePath();
    }

    const geo = extrudeShapeXZ(shape, 0.35);
    const bodyMesh = new THREE.Mesh(geo, MATS.gateFill);
    bodyMesh.userData = { kind: 'gate', comp, fullId: resolvedId };
    state.clickableGates.push(bodyMesh);
    group.add(bodyMesh);

    const outlineMat = isSwitching ? MATS.pinBorderHi : MATS.gateOutline;
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), outlineMat));

    if (hasBubble) {
        const bGeo = new THREE.CylinderGeometry(bubbleR, bubbleR, 0.35, 18);
        const bMesh = new THREE.Mesh(bGeo, MATS.bubbleFill);
        bMesh.position.set(-bubbleR, 0.18, 0);
        group.add(bMesh);
        const bOutline = new THREE.LineSegments(new THREE.EdgesGeometry(bGeo, 35), outlineMat);
        bOutline.position.copy(bMesh.position);
        group.add(bOutline);
    }

    const theme = getActiveTheme();
    if (isSwitching || isPending) {
        const tagColor = isSwitching ? theme.textHigh : theme.textSecondary;
        const tag = createTextSprite(isSwitching ? 'Δ' : '…', tagColor, 22, 0.72);
        tag.position.set(bodyEndX - s * 0.48, 0.65, -(s / 2) - 0.55);
        tag.renderOrder = 5;
        group.add(tag);
    }

    if (comp.name === 'Controlled Buffer') {
        const ctrlLocal = getGateControlPinLocal(comp);
        if (ctrlLocal) {
            const cx = ctrlLocal.lx * SCALE;
            const cz = ctrlLocal.ly * SCALE;
            const gs = state.simulator ? state.simulator.getGateState(resolvedId) : { ins: [0, 0], out: 'Z' };
            const enVal = gs.ins[1] ?? 0;
            const stub = createWireSegment({ x: cx, z: cz > 0 ? 0.45 : -0.45 }, { x: cx, z: cz }, 0.085, getSignalMat(enVal), 0.14, 3);
            if (stub) group.add(stub);
            const enLbl = createTextSprite('EN', theme.textSecondary, 16, 0.42);
            enLbl.position.set(cx + 0.45, 0.55, cz + (cz > 0 ? 0.12 : -0.12));
            group.add(enLbl);
        }
    }

    const shortName = comp.name === 'Controlled Buffer' ? 'BUF' : comp.name.replace(' Gate', '');
    const shortNameColor = isSwitching ? theme.textHigh : theme.textPrimary;
    const labelW = (comp.name === 'Buffer' || comp.name === 'Controlled Buffer')
        ? getGateTotalWidth(comp) * SCALE
        : s;
    const lbl = createTextSprite(shortName, shortNameColor, 24, comp.name === 'Controlled Buffer' ? 0.65 : 0.85);
    lbl.position.set(bodyEndX - labelW * 0.52, 0.55, 0);
    group.add(lbl);

    return group;
}