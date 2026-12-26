import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { MATS } from './materials.js';
import { createTextSprite, extrudeShapeXZ } from './primitives.js';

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
    } else if (comp.name === 'NOT Gate' || comp.name === 'Buffer') {
        const w = (comp.name === 'NOT Gate' ? s - bubbleR * 2 : s);
        const h = w * 0.55;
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

    if (isSwitching || isPending) {
        const tagColor = isSwitching
            ? (state.isDarkRender ? '#f87171' : '#dc2626')
            : (state.isDarkRender ? '#d1d5db' : '#6b7280');
        const tag = createTextSprite(isSwitching ? 'Δ' : '…', tagColor, 22, 0.72);
        tag.position.set(bodyEndX - s * 0.48, 0.65, -(s / 2) - 0.55);
        tag.renderOrder = 5;
        group.add(tag);
    }

    const shortName = comp.name.replace(' Gate', '');
    const shortNameColor = isSwitching ? '#dc2626' : (state.isDarkRender ? '#111827' : '#4b5563');
    const lbl = createTextSprite(shortName, shortNameColor, 24, 0.85);
    lbl.position.set(bodyEndX - s * 0.48, 0.55, 0);
    group.add(lbl);

    return group;
}
