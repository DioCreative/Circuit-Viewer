import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { getGateCMOSInfo, getGateInputOffsets, getGateTotalWidth } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { createTextSprite, createWireSegment, addPolyline } from './primitives.js';

/**
 * Garante matematicamente que todos os pontos ligados a um barramento vertical (busX)
 * ficam unidos sem falhas: a espinha vertical vai sempre de min(z) até max(z).
 */
/**
 * Desenha um ponto sólido de junção (dot) onde dois ou mais condutores do mesmo sinal
 * se ligam eletricamente em "T" ou cruzamento ligado (nunca em cruzamentos isolados).
 */
function addJunctionDot(group, x, z, val, baseR = 0.088, yHeight = 0.115) {
    const r = getSignalRadius(val, baseR);
    const geo = new THREE.CylinderGeometry(r, r, 0.09, 14);
    const dot = new THREE.Mesh(geo, getSignalMat(val));
    dot.position.set(x, yHeight, z);
    dot.renderOrder = 4;
    group.add(dot);
}

function connectVerticalBus(group, busX, points, val, baseR = 0.045) {
    if (!points || points.length === 0) return;
    let zMin = Infinity;
    let zMax = -Infinity;
    for (const pt of points) {
        if (pt.z < zMin) zMin = pt.z;
        if (pt.z > zMax) zMax = pt.z;
        if (Math.abs(pt.x - busX) > 0.001) {
            addPolyline(group, [pt, { x: busX, z: pt.z }], val, baseR);
        }
    }
    if (zMax - zMin > 0.001) {
        addPolyline(group, [{ x: busX, z: zMin }, { x: busX, z: zMax }], val, baseR);
        // Adicionar ponto de junção (dot) em cada ligação em "T" ao longo da espinha vertical
        const dottedZ = [];
        for (const pt of points) {
            if (Math.abs(pt.x - busX) <= 0.001) continue;
            const isInteriorT = pt.z > zMin + 0.008 && pt.z < zMax - 0.008;
            if (isInteriorT && !dottedZ.some(z => Math.abs(z - pt.z) < 0.01)) {
                dottedZ.push(pt.z);
                addJunctionDot(group, busX, pt.z, val, Math.max(0.082, baseR * 1.9));
            }
        }
    }
}

export function buildTransistorDia(type, x, z, scale = 0.72, gateVal = 0, meta = {}) {
    const g = new THREE.Group();
    const isPMOS = type === 'PMOS';
    const conducts = isPMOS ? (gateVal === 0) : (gateVal === 1);

    const gateMat = getSignalMat(gateVal);
    const chanMat = !state.isInteractive
        ? MATS.mosChannelNeutral
        : (conducts ? MATS.mosChannelOn : MATS.mosChannelOff);

    const barThick = 0.08 * scale;
    const barH = 0.16;
    const gateH = 1.05 * scale;
    const chanH = 1.10 * scale;

    // Left Side: Gate vertical plate at x = -0.22 * scale
    const gatePlateX = -0.22 * scale;
    const gatePlate = new THREE.Mesh(new THREE.BoxGeometry(barThick, barH, gateH), gateMat);
    gatePlate.position.set(gatePlateX, 0.11, 0);
    gatePlate.renderOrder = 3;
    g.add(gatePlate);

    // Gate horizontal lead coming from left
    const leadLen = 0.42 * scale;
    const gatePinLocalX = gatePlateX - leadLen;
    const leadEndX = isPMOS ? (gatePlateX - 0.16 * scale) : gatePlateX;
    const leadMesh = createWireSegment(
        { x: gatePinLocalX, z: 0 },
        { x: leadEndX, z: 0 },
        0.045 * scale,
        gateMat,
        0.11,
        3
    );
    if (leadMesh) g.add(leadMesh);

    // PMOS inversion bubble right at the junction between gate lead and gate plate
    if (isPMOS) {
        const r = 0.11 * scale;
        const bGeo = new THREE.CylinderGeometry(r, r, barH + 0.02, 16);
        const bMesh = new THREE.Mesh(bGeo, MATS.mosBubbleFill);
        bMesh.position.set(gatePlateX - r - 0.02 * scale, 0.11, 0);
        bMesh.renderOrder = 3;
        g.add(bMesh);
        const bOutline = new THREE.LineSegments(
            new THREE.EdgesGeometry(bGeo, 35),
            state.isInteractive && gateVal ? MATS.pinBorderHi : MATS.pinBorder
        );
        bOutline.position.copy(bMesh.position);
        bOutline.renderOrder = 3;
        g.add(bOutline);
    }

    // Clear insulating gap (SiO2) between gatePlateX (-0.22*s) and chanX (+0.18*s)
    const chanX = 0.18 * scale;
    const pinX = 0.44 * scale;
    const halfChan = chanH / 2;
    const stubY = 0.24 * scale;

    // Right Side: Channel vertical bar
    const chanBar = new THREE.Mesh(new THREE.BoxGeometry(barThick * (state.isInteractive && conducts ? 1.35 : 1), barH, chanH), chanMat);
    chanBar.position.set(chanX, 0.11, 0);
    chanBar.renderOrder = 3;
    g.add(chanBar);

    // Top step: horizontal right then vertical up (─┘)
    const topHStep = new THREE.Mesh(new THREE.BoxGeometry(pinX - chanX + barThick, barH, barThick), chanMat);
    topHStep.position.set((chanX + pinX) / 2, 0.11, -halfChan);
    topHStep.renderOrder = 3;
    g.add(topHStep);
    const topVStub = new THREE.Mesh(new THREE.BoxGeometry(barThick, barH, stubY), chanMat);
    topVStub.position.set(pinX, 0.11, -halfChan - stubY / 2);
    topVStub.renderOrder = 3;
    g.add(topVStub);

    // Bottom step: horizontal right then vertical down (─┐)
    const botHStep = new THREE.Mesh(new THREE.BoxGeometry(pinX - chanX + barThick, barH, barThick), chanMat);
    botHStep.position.set((chanX + pinX) / 2, 0.11, halfChan);
    botHStep.renderOrder = 3;
    g.add(botHStep);
    const botVStub = new THREE.Mesh(new THREE.BoxGeometry(barThick, barH, stubY), chanMat);
    botVStub.position.set(pinX, 0.11, halfChan + stubY / 2);
    botVStub.renderOrder = 3;
    g.add(botVStub);

    // Subtle P / N tag to the right
    const tagColor = state.isDarkRender
        ? (state.isInteractive ? (conducts ? '#f87171' : '#6b7280') : '#e5e7eb')
        : (state.isInteractive ? (conducts ? '#dc2626' : '#9ca3af') : '#6b7280');
    const tag = createTextSprite(isPMOS ? 'P' : 'N', tagColor, 22, 0.48 * scale);
    tag.position.set(pinX + 0.24 * scale, 0.35, 0);
    tag.renderOrder = 4;
    g.add(tag);

    // Invisible clickable hitbox for Inspector
    const hitGeo = new THREE.BoxGeometry(1.35 * scale, 0.45, (chanH + stubY * 2) * 1.05);
    const hitMesh = new THREE.Mesh(hitGeo, MATS.hitBoxInvisible);
    hitMesh.position.set(0.05 * scale, 0.2, 0);
    hitMesh.userData = {
        kind: 'transistor',
        mosType: type,
        gateVal,
        conducts,
        label: meta.label || type,
        parentComp: meta.comp || null,
        inputName: meta.inputName || 'A'
    };
    state.clickableTransistors.push(hitMesh);
    g.add(hitMesh);

    g.position.set(x, 0, z);
    return {
        group: g,
        conducts,
        gatePin: { x: x + gatePinLocalX, z },
        topPin:  { x: x + pinX, z: z - halfChan - stubY },
        botPin:  { x: x + pinX, z: z + halfChan + stubY }
    };
}

export function buildVddTerminal(x, z) {
    const g = new THREE.Group();
    const mat = getSignalMat(1);
    const stem = createWireSegment({ x, z }, { x, z: z - 0.28 }, getSignalRadius(1, 0.045), mat, 0.10, 3);
    if (stem) g.add(stem);
    const cap = createWireSegment({ x: x - 0.22, z: z - 0.28 }, { x: x + 0.22, z: z - 0.28 }, getSignalRadius(1, 0.045), mat, 0.10, 3);
    if (cap) g.add(cap);
    const vddColor = state.isDarkRender
        ? (state.isInteractive ? '#f87171' : '#ffffff')
        : (state.isInteractive ? '#dc2626' : '#374151');
    const lbl = createTextSprite('+3.3V', vddColor, 20, 0.56);
    lbl.position.set(x, 0.42, z - 0.54);
    lbl.renderOrder = 4;
    g.add(lbl);
    return g;
}

export function buildGroundSymbol(x, z) {
    const g = new THREE.Group();
    const stem = createWireSegment({ x, z }, { x, z: z + 0.24 }, 0.045, MATS.gndDark, 0.10, 3);
    if (stem) g.add(stem);
    [0.68, 0.44, 0.22].forEach((w, i) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.07), MATS.gndDark);
        bar.position.set(x, 0.10, z + 0.24 + i * 0.16);
        bar.renderOrder = 3;
        g.add(bar);
    });
    return g;
}

export function buildDetailedCMOSGate(comp, gateFullId = null) {
    const group = new THREE.Group();
    const resolvedId = gateFullId || `root/${comp.id}`;
    const isSwitching = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.lastChangedGates.has(resolvedId);
    const isPending = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.pendingGates.has(resolvedId);
    const info = getGateCMOSInfo(comp.name, comp.inputs);
    const gateState = state.simulator ? state.simulator.getGateState(resolvedId) : { ins: [], out: 0 };
    const totalW = getGateTotalWidth(comp) * SCALE;
    const inOffsets = getGateInputOffsets(comp).map(o => o * SCALE);
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

    const xLeft = -totalW;
    const xRight = 0;
    const nIn = info.inputs;
    const extraLanes = Math.max(0, nIn - 1);
    const isXorType = comp.name === 'XOR Gate' || comp.name === 'XNOR Gate';
    const boxH = isXorType ? 9.6 : Math.max(8.2, 7.8 + extraLanes * 0.65);
    const zTop = -boxH / 2;
    const zBot = boxH / 2;

    // Layer 2: Almost opaque white CAD Frame (hides ~90% of external wires passing behind)
    const planeGeo = new THREE.PlaneGeometry(totalW, boxH);
    planeGeo.rotateX(-Math.PI / 2);
    const planeMesh = new THREE.Mesh(planeGeo, MATS.cmosFrameFill);
    planeMesh.position.set(-totalW / 2, 0.04, 0);
    planeMesh.renderOrder = 2;
    planeMesh.userData = { kind: 'gate', comp, fullId: resolvedId };
    state.clickableGates.push(planeMesh);
    group.add(planeMesh);

    const borderPts = [
        new THREE.Vector3(xLeft, 0.06, zTop),
        new THREE.Vector3(xRight, 0.06, zTop),
        new THREE.Vector3(xRight, 0.06, zBot),
        new THREE.Vector3(xLeft, 0.06, zBot),
        new THREE.Vector3(xLeft, 0.06, zTop)
    ];
    const borderLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(borderPts),
        isSwitching ? MATS.pinBorderHi : MATS.cmosFrameBorder
    );
    borderLine.renderOrder = 2;
    group.add(borderLine);

    if (isSwitching || isPending) {
        const badgeColor = isSwitching
            ? (state.isDarkRender ? '#f87171' : '#dc2626')
            : (state.isDarkRender ? '#d1d5db' : '#6b7280');
        const badge = createTextSprite(isSwitching ? 'COMUTOU (Δ)' : 'A PROP...', badgeColor, 18, 0.56);
        badge.position.set(-totalW / 2, 0.48, zTop - 0.36);
        badge.renderOrder = 5;
        group.add(badge);
    }

    const cx = -totalW / 2;

    // -----------------------------------------------------------------
    // NOT GATE
    // -----------------------------------------------------------------
    if (comp.name === 'NOT Gate') {
        const aVal = gateState.ins[0] || 0;
        const outVal = gateState.out;
        const p1 = buildTransistorDia('PMOS', cx + 0.15, -1.25, 0.72, aVal, { comp, label: 'PMOS Q1 (Pull-Up)', inputName: 'A' });
        const n1 = buildTransistorDia('NMOS', cx + 0.15, 1.25, 0.72, aVal, { comp, label: 'NMOS Q2 (Pull-Down)', inputName: 'A' });
        group.add(p1.group, n1.group);

        group.add(buildVddTerminal(p1.topPin.x, p1.topPin.z));
        group.add(buildGroundSymbol(n1.botPin.x, n1.botPin.z));

        addPolyline(group, [p1.botPin, n1.topPin], outVal);
        addPolyline(group, [{ x: p1.botPin.x, z: 0 }, { x: xRight, z: 0 }], outVal);
        addJunctionDot(group, p1.botPin.x, 0, outVal);

        const busX = p1.gatePin.x - 0.25;
        connectVerticalBus(group, busX, [{ x: xLeft, z: 0 }, p1.gatePin, n1.gatePin], aVal);
    }
    // -----------------------------------------------------------------
    // NAND GATE & AND GATE (PMOS parallel with overhead routing, NMOS series)
    // -----------------------------------------------------------------
    else if (comp.name === 'NAND Gate' || comp.name === 'AND Gate') {
        const isAND = comp.name === 'AND Gate';
        const n = info.inputs;
        const nandOut = isAND ? (gateState.out ? 0 : 1) : gateState.out;
        const stageRight = isAND ? -1.75 : xRight;
        const leftLaneWidth = 0.45 + n * 0.28;
        const availW = (stageRight - 0.35) - (xLeft + leftLaneWidth);
        const pSpacing = n > 1 ? Math.min(1.65, availW / n) : 1.4;
        const tScale = Math.min(0.68, Math.max(0.46, pSpacing * 0.42));
        const pStartX = xLeft + leftLaneWidth + 0.55;
        const pmosZ = zTop + 1.45 + extraLanes * 0.28;
        const midZ = pmosZ + 0.95;

        // PMOS in parallel (each with its own +3.3V terminal)
        const pmosList = [];
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('PMOS', pStartX + i * pSpacing, pmosZ, tScale, inVal, {
                comp, label: `PMOS Q${i + 1} (Pull-Up ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            pmosList.push(t);
            group.add(buildVddTerminal(t.topPin.x, t.topPin.z));
            addPolyline(group, [t.botPin, { x: t.botPin.x, z: midZ }], nandOut);
        }
        if (pmosList.length > 1) {
            addPolyline(group, [
                { x: pmosList[0].botPin.x, z: midZ },
                { x: pmosList[pmosList.length - 1].botPin.x, z: midZ }
            ], nandOut);
            // Pontos de junção em "T" no barramento intermédio (drenos PMOS + NMOS + saída)
            addJunctionDot(group, pmosList[0].botPin.x, midZ, nandOut);
            for (let i = 1; i < pmosList.length; i++) {
                addJunctionDot(group, pmosList[i].botPin.x, midZ, nandOut);
            }
        }

        // NMOS in series (below PMOS 0)
        const nmosList = [];
        const nStartZ = midZ + 0.9;
        const nStepZ = Math.min(1.55, (zBot - 0.85 - nStartZ) / Math.max(1, n - 0.3));
        const nScale = Math.min(tScale, 0.62);
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('NMOS', pStartX, nStartZ + i * nStepZ, nScale, inVal, {
                comp, label: `NMOS Q${n + i + 1} (Pull-Down ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            nmosList.push(t);
        }
        for (let i = 0; i < n; i++) {
            const t = nmosList[i];
            if (i === 0) {
                addPolyline(group, [{ x: pmosList[0].botPin.x, z: midZ }, t.topPin], nandOut);
            } else {
                let pathFromTop = (nandOut === 1);
                for (let k = 0; k < i; k++) if (!nmosList[k].conducts) pathFromTop = false;
                addPolyline(group, [nmosList[i - 1].botPin, t.topPin], pathFromTop ? 1 : 0);
            }
            if (i === n - 1) {
                group.add(buildGroundSymbol(t.botPin.x, t.botPin.z));
            }
        }

        // NON-OVERLAPPING INPUT ROUTING
        inOffsets.forEach((zIn, i) => {
            if (i >= n) return;
            const inVal = gateState.ins[i] || 0;
            const busX = xLeft + 0.30 + (n - 1 - i) * 0.26;
            const pTarget = pmosList[i];
            const nTarget = nmosList[i];

            if (i === 0) {
                connectVerticalBus(group, busX, [{ x: xLeft, z: zIn }, pTarget.gatePin, nTarget.gatePin], inVal);
            } else {
                const overZ = zTop + 0.22 + (i - 1) * 0.24;
                const corridorX = pTarget.gatePin.x - 0.14;
                connectVerticalBus(group, busX, [{ x: xLeft, z: zIn }, nTarget.gatePin, { x: busX, z: overZ }], inVal);
                addPolyline(group, [
                    { x: busX, z: overZ },
                    { x: corridorX, z: overZ },
                    { x: corridorX, z: pTarget.gatePin.z },
                    pTarget.gatePin
                ], inVal);
            }
        });

        const nandOutX = pmosList[pmosList.length - 1].botPin.x;
        if (!isAND) {
            addPolyline(group, [
                { x: nandOutX, z: midZ },
                { x: nandOutX + 0.25, z: midZ },
                { x: nandOutX + 0.25, z: 0 },
                { x: xRight, z: 0 }
            ], nandOut);
        } else {
            // Inverter stage for AND Gate (guaranteed connection via connectVerticalBus)
            const invX = xRight - 0.85;
            const pInv = buildTransistorDia('PMOS', invX, -1.25, 0.58, nandOut, { comp, label: 'PMOS Inversor', inputName: 'NAND' });
            const nInv = buildTransistorDia('NMOS', invX, 1.25, 0.58, nandOut, { comp, label: 'NMOS Inversor', inputName: 'NAND' });
            group.add(pInv.group, nInv.group);
            group.add(buildVddTerminal(pInv.topPin.x, pInv.topPin.z));
            group.add(buildGroundSymbol(nInv.botPin.x, nInv.botPin.z));
            addPolyline(group, [pInv.botPin, nInv.topPin], gateState.out);
            addPolyline(group, [{ x: pInv.botPin.x, z: 0 }, { x: xRight, z: 0 }], gateState.out);
            addJunctionDot(group, pInv.botPin.x, 0, gateState.out);

            const invBusX = pInv.gatePin.x - 0.18;
            connectVerticalBus(group, invBusX, [
                { x: nandOutX, z: midZ },
                pInv.gatePin,
                nInv.gatePin
            ], nandOut);
        }
    }
    // -----------------------------------------------------------------
    // NOR GATE & OR GATE (PMOS series, NMOS parallel with under-routing)
    // -----------------------------------------------------------------
    else if (comp.name === 'NOR Gate' || comp.name === 'OR Gate') {
        const isOR = comp.name === 'OR Gate';
        const n = info.inputs;
        const norOut = isOR ? (gateState.out ? 0 : 1) : gateState.out;
        const stageRight = isOR ? -1.75 : xRight;
        const leftLaneWidth = 0.45 + n * 0.28;
        const availW = (stageRight - 0.35) - (xLeft + leftLaneWidth);
        const nSpacing = n > 1 ? Math.min(1.65, availW / n) : 1.4;
        const tScale = Math.min(0.68, Math.max(0.46, nSpacing * 0.42));
        const pStartX = xLeft + leftLaneWidth + 0.55;
        const nmosZ = zBot - 1.45 - extraLanes * 0.28;
        const midZ = nmosZ - 0.95;

        // PMOS in series (top)
        const pmosList = [];
        const pStartZ = zTop + 1.15;
        const pStepZ = Math.min(1.5, (midZ - 0.85 - pStartZ) / Math.max(1, n - 0.3));
        const pScale = Math.min(tScale, 0.62);
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('PMOS', pStartX, pStartZ + i * pStepZ, pScale, inVal, {
                comp, label: `PMOS Q${i + 1} (Pull-Up ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            pmosList.push(t);
        }
        for (let i = 0; i < n; i++) {
            const t = pmosList[i];
            if (i === 0) {
                group.add(buildVddTerminal(t.topPin.x, t.topPin.z));
            } else {
                let pathFromVdd = true;
                for (let k = 0; k < i; k++) if (!pmosList[k].conducts) pathFromVdd = false;
                addPolyline(group, [pmosList[i - 1].botPin, t.topPin], pathFromVdd ? 1 : 0);
            }
        }

        // NMOS in parallel (bottom, each with its own GND symbol)
        const nmosList = [];
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('NMOS', pStartX + i * nSpacing, nmosZ, tScale, inVal, {
                comp, label: `NMOS Q${n + i + 1} (Pull-Down ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            nmosList.push(t);
            addPolyline(group, [{ x: t.topPin.x, z: midZ }, t.topPin], norOut);
            group.add(buildGroundSymbol(t.botPin.x, t.botPin.z));
        }
        if (nmosList.length > 1) {
            addPolyline(group, [
                { x: nmosList[0].topPin.x, z: midZ },
                { x: nmosList[nmosList.length - 1].topPin.x, z: midZ }
            ], norOut);
            // Pontos de junção em "T" no barramento intermédio (drenos PMOS + NMOS + saída)
            addJunctionDot(group, nmosList[0].topPin.x, midZ, norOut);
            for (let i = 1; i < nmosList.length; i++) {
                addJunctionDot(group, nmosList[i].topPin.x, midZ, norOut);
            }
        }
        addPolyline(group, [pmosList[pmosList.length - 1].botPin, { x: nmosList[0].topPin.x, z: midZ }], norOut);

        // NON-OVERLAPPING INPUT ROUTING
        inOffsets.forEach((zIn, i) => {
            if (i >= n) return;
            const inVal = gateState.ins[i] || 0;
            const busX = xLeft + 0.30 + (n - 1 - i) * 0.26;
            const pTarget = pmosList[i];
            const nTarget = nmosList[i];

            if (i === 0) {
                connectVerticalBus(group, busX, [{ x: xLeft, z: zIn }, pTarget.gatePin, nTarget.gatePin], inVal);
            } else {
                const underZ = zBot - 0.22 - (i - 1) * 0.24;
                const corridorX = nTarget.gatePin.x - 0.14;
                connectVerticalBus(group, busX, [{ x: xLeft, z: zIn }, pTarget.gatePin, { x: busX, z: underZ }], inVal);
                addPolyline(group, [
                    { x: busX, z: underZ },
                    { x: corridorX, z: underZ },
                    { x: corridorX, z: nTarget.gatePin.z },
                    nTarget.gatePin
                ], inVal);
            }
        });

        const norOutX = nmosList[nmosList.length - 1].topPin.x;
        if (!isOR) {
            addPolyline(group, [
                { x: norOutX, z: midZ },
                { x: norOutX + 0.25, z: midZ },
                { x: norOutX + 0.25, z: 0 },
                { x: xRight, z: 0 }
            ], norOut);
        } else {
            // Inverter stage for OR Gate (guaranteed connection via connectVerticalBus)
            const invX = xRight - 0.85;
            const pInv = buildTransistorDia('PMOS', invX, -1.25, 0.58, norOut, { comp, label: 'PMOS Inversor', inputName: 'NOR' });
            const nInv = buildTransistorDia('NMOS', invX, 1.25, 0.58, norOut, { comp, label: 'NMOS Inversor', inputName: 'NOR' });
            group.add(pInv.group, nInv.group);
            group.add(buildVddTerminal(pInv.topPin.x, pInv.topPin.z));
            group.add(buildGroundSymbol(nInv.botPin.x, nInv.botPin.z));
            addPolyline(group, [pInv.botPin, nInv.topPin], gateState.out);
            addPolyline(group, [{ x: pInv.botPin.x, z: 0 }, { x: xRight, z: 0 }], gateState.out);
            addJunctionDot(group, pInv.botPin.x, 0, gateState.out);

            const invBusX = pInv.gatePin.x - 0.18;
            connectVerticalBus(group, invBusX, [
                { x: norOutX, z: midZ },
                pInv.gatePin,
                nInv.gatePin
            ], norOut);
        }
    }
    // -----------------------------------------------------------------
    // XOR / XNOR GATE (12T Static CMOS: 2 Inverters + 8T Complementary Core)
    // Mathematically wired via 4 dedicated horizontal signal rails (A, B, ¬A, ¬B)
    // -----------------------------------------------------------------
    else if (comp.name === 'XOR Gate' || comp.name === 'XNOR Gate') {
        const isXNOR = comp.name === 'XNOR Gate';
        const a = gateState.ins[0] || 0;
        const b = gateState.ins[1] || 0;
        const na = a ? 0 : 1;
        const nb = b ? 0 : 1;
        const outVal = gateState.out;
        const sigVal = { A: a, B: b, nA: na, nB: nb };
        const sigLbl = { A: 'A', B: 'B', nA: '¬A', nB: '¬B' };

        const zInA = inOffsets[0] !== undefined ? inOffsets[0] : -2.0;
        const zInB = inOffsets[1] !== undefined ? inOffsets[1] : 2.0;
        const tScale = 0.44;

        // 4 Horizontal Signal Rails (2 overhead above +3.3V, 2 underneath below GND)
        const railZ = {
            A:  zTop + 0.25,
            nA: zTop + 0.52,
            nB: zBot - 0.52,
            B:  zBot - 0.25
        };

        // 4 Columns: [Inv A] [Inv B] [Core Branch 1] [Core Branch 2]
        const leftBusA = xLeft + 0.26;
        const leftBusB = xLeft + 0.52;
        const colStart = xLeft + 1.25;
        const colStep = (xRight - 0.75 - colStart) / 3;
        const colX = [0, 1, 2, 3].map(i => colStart + i * colStep);

        // --- Column 0: Inverter A -> ¬A ---
        const pInvA = buildTransistorDia('PMOS', colX[0], -1.65, tScale, a, { comp, label: 'PMOS Inv(A)', inputName: 'A' });
        const nInvA = buildTransistorDia('NMOS', colX[0],  1.65, tScale, a, { comp, label: 'NMOS Inv(A)', inputName: 'A' });
        group.add(pInvA.group, nInvA.group);
        group.add(buildVddTerminal(pInvA.topPin.x, pInvA.topPin.z));
        group.add(buildGroundSymbol(nInvA.botPin.x, nInvA.botPin.z));
        addPolyline(group, [pInvA.botPin, nInvA.topPin], na);

        // Connect Input A -> leftBusA -> InvA gates & top rail A
        connectVerticalBus(group, leftBusA, [
            { x: xLeft, z: zInA },
            pInvA.gatePin,
            nInvA.gatePin,
            { x: leftBusA, z: railZ.A }
        ], a);

        // Connect ¬A output up to rail nA
        const naTapX = pInvA.botPin.x + 0.16;
        addPolyline(group, [
            { x: pInvA.botPin.x, z: 0 },
            { x: naTapX, z: 0 },
            { x: naTapX, z: railZ.nA }
        ], na);
        addJunctionDot(group, pInvA.botPin.x, 0, na, 0.075);

        // --- Column 1: Inverter B -> ¬B ---
        const pInvB = buildTransistorDia('PMOS', colX[1], -1.65, tScale, b, { comp, label: 'PMOS Inv(B)', inputName: 'B' });
        const nInvB = buildTransistorDia('NMOS', colX[1],  1.65, tScale, b, { comp, label: 'NMOS Inv(B)', inputName: 'B' });
        group.add(pInvB.group, nInvB.group);
        group.add(buildVddTerminal(pInvB.topPin.x, pInvB.topPin.z));
        group.add(buildGroundSymbol(nInvB.botPin.x, nInvB.botPin.z));
        addPolyline(group, [pInvB.botPin, nInvB.topPin], nb);

        // Connect Input B -> leftBusB -> bottom rail B -> InvB gates
        const invBGateBusX = pInvB.gatePin.x - 0.14;
        connectVerticalBus(group, leftBusB, [
            { x: xLeft, z: zInB },
            { x: leftBusB, z: railZ.B }
        ], b);
        addPolyline(group, [{ x: leftBusB, z: railZ.B }, { x: invBGateBusX, z: railZ.B }], b);
        connectVerticalBus(group, invBGateBusX, [
            { x: invBGateBusX, z: railZ.B },
            pInvB.gatePin,
            nInvB.gatePin
        ], b);

        // Connect ¬B output down to rail nB
        const nbTapX = pInvB.botPin.x + 0.16;
        addPolyline(group, [
            { x: pInvB.botPin.x, z: 0 },
            { x: nbTapX, z: 0 },
            { x: nbTapX, z: railZ.nB }
        ], nb);
        addJunctionDot(group, pInvB.botPin.x, 0, nb, 0.075);

        // --- Columns 2 & 3: 8T Complementary XOR / XNOR Core ---
        // XOR:  PU = (¬A·B) || (A·¬B)  |  PD = (A·B) || (¬A·¬B)
        // XNOR: PU = (A·B)  || (¬A·¬B) |  PD = (A·¬B) || (¬A·B)
        const coreBranches = isXNOR
            ? [
                { pTop: 'A',  pBot: 'B',  nTop: 'A',  nBot: 'nB' },
                { pTop: 'nA', pBot: 'nB', nTop: 'nA', nBot: 'B'  }
              ]
            : [
                { pTop: 'nA', pBot: 'B',  nTop: 'A',  nBot: 'B'  },
                { pTop: 'A',  pBot: 'nB', nTop: 'nA', nBot: 'nB' }
              ];

        const railMaxX = { A: leftBusA, nA: naTapX, B: invBGateBusX, nB: nbTapX };
        const railTaps = { A: [], nA: [], B: [invBGateBusX], nB: [] };
        const coreOutPins = [];

        coreBranches.forEach((br, idx) => {
            const x = colX[2 + idx];
            const pT = buildTransistorDia('PMOS', x, -2.35, tScale, sigVal[br.pTop], { comp, label: `PMOS R${idx+1}a (${sigLbl[br.pTop]})`, inputName: sigLbl[br.pTop] });
            const pB = buildTransistorDia('PMOS', x, -1.05, tScale, sigVal[br.pBot], { comp, label: `PMOS R${idx+1}b (${sigLbl[br.pBot]})`, inputName: sigLbl[br.pBot] });
            const nT = buildTransistorDia('NMOS', x,  1.05, tScale, sigVal[br.nTop], { comp, label: `NMOS R${idx+1}a (${sigLbl[br.nTop]})`, inputName: sigLbl[br.nTop] });
            const nB = buildTransistorDia('NMOS', x,  2.35, tScale, sigVal[br.nBot], { comp, label: `NMOS R${idx+1}b (${sigLbl[br.nBot]})`, inputName: sigLbl[br.nBot] });
            group.add(pT.group, pB.group, nT.group, nB.group);

            group.add(buildVddTerminal(pT.topPin.x, pT.topPin.z));
            addPolyline(group, [pT.botPin, pB.topPin], pT.conducts ? 1 : 0);
            addPolyline(group, [pB.botPin, nT.topPin], outVal);
            addPolyline(group, [nT.botPin, nB.topPin], (outVal && nT.conducts) ? 1 : 0);
            group.add(buildGroundSymbol(nB.botPin.x, nB.botPin.z));
            coreOutPins.push(pB.botPin.x);

            // Tap each transistor gate cleanly from its dedicated horizontal rail
            // Outer corridor (left) for top/bottom rails, inner corridor for middle transistors
            const tapA  = pT.gatePin.x - 0.14;
            const tapB  = pT.gatePin.x - 0.28;
            const entries = [
                { sig: br.pTop, pin: pT.gatePin, tx: tapA },
                { sig: br.pBot, pin: pB.gatePin, tx: tapB },
                { sig: br.nTop, pin: nT.gatePin, tx: tapA },
                { sig: br.nBot, pin: nB.gatePin, tx: tapB }
            ];
            entries.forEach(({ sig, pin, tx }) => {
                if (tx > railMaxX[sig]) railMaxX[sig] = tx;
                railTaps[sig].push(tx);
                addPolyline(group, [
                    { x: tx, z: railZ[sig] },
                    { x: tx, z: pin.z },
                    pin
                ], sigVal[sig], 0.036);
            });
        });

        // Draw the 4 horizontal signal rails spanning from their source to their rightmost tap
        addPolyline(group, [{ x: leftBusA, z: railZ.A },  { x: railMaxX.A,  z: railZ.A  }], a,  0.038);
        addPolyline(group, [{ x: naTapX,   z: railZ.nA }, { x: railMaxX.nA, z: railZ.nA }], na, 0.038);
        addPolyline(group, [{ x: leftBusB, z: railZ.B },  { x: railMaxX.B,  z: railZ.B  }], b,  0.038);
        addPolyline(group, [{ x: nbTapX,   z: railZ.nB }, { x: railMaxX.nB, z: railZ.nB }], nb, 0.038);

        // Pontos de junção em "T" nos 4 barramentos horizontais (apenas onde há derivação real)
        ['A', 'nA', 'B', 'nB'].forEach((sig) => {
            const seenX = [];
            railTaps[sig].forEach((tx) => {
                if (tx < railMaxX[sig] - 0.01 && !seenX.some(x => Math.abs(x - tx) < 0.01)) {
                    seenX.push(tx);
                    addJunctionDot(group, tx, railZ[sig], sigVal[sig], 0.072);
                }
            });
        });

        // Join both core branch outputs at z = 0 and exit right
        addPolyline(group, [{ x: coreOutPins[0], z: 0 }, { x: xRight, z: 0 }], outVal);
        coreOutPins.forEach((ox) => addJunctionDot(group, ox, 0, outVal, 0.078));
    }
    // -----------------------------------------------------------------
    // BUFFER (2 Inverters side by side, mathematically wired)
    // -----------------------------------------------------------------
    else if (comp.name === 'Buffer') {
        const aVal = gateState.ins[0] || 0;
        const midVal = aVal ? 0 : 1;
        const outVal = gateState.out;

        const p1 = buildTransistorDia('PMOS', cx - 0.65, -1.25, 0.56, aVal, { comp, label: 'PMOS Estágio 1', inputName: 'A' });
        const n1 = buildTransistorDia('NMOS', cx - 0.65,  1.25, 0.56, aVal, { comp, label: 'NMOS Estágio 1', inputName: 'A' });
        const p2 = buildTransistorDia('PMOS', cx + 0.65, -1.25, 0.56, midVal, { comp, label: 'PMOS Estágio 2', inputName: '¬A' });
        const n2 = buildTransistorDia('NMOS', cx + 0.65,  1.25, 0.56, midVal, { comp, label: 'NMOS Estágio 2', inputName: '¬A' });
        group.add(p1.group, n1.group, p2.group, n2.group);

        group.add(buildVddTerminal(p1.topPin.x, p1.topPin.z));
        group.add(buildGroundSymbol(n1.botPin.x, n1.botPin.z));
        group.add(buildVddTerminal(p2.topPin.x, p2.topPin.z));
        group.add(buildGroundSymbol(n2.botPin.x, n2.botPin.z));

        // Stage 1 input bus
        connectVerticalBus(group, p1.gatePin.x - 0.18, [{ x: xLeft, z: 0 }, p1.gatePin, n1.gatePin], aVal);
        // Stage 1 output -> Stage 2 input bus
        addPolyline(group, [p1.botPin, n1.topPin], midVal);
        connectVerticalBus(group, p2.gatePin.x - 0.16, [{ x: p1.botPin.x, z: 0 }, p2.gatePin, n2.gatePin], midVal);
        addJunctionDot(group, p1.botPin.x, 0, midVal);
        // Stage 2 output -> right border
        addPolyline(group, [p2.botPin, n2.topPin], outVal);
        addPolyline(group, [{ x: p2.botPin.x, z: 0 }, { x: xRight, z: 0 }], outVal);
        addJunctionDot(group, p2.botPin.x, 0, outVal);
    }

    // Input labels (A, B, C...)
    inOffsets.forEach((zIn, idx) => {
        const inVal = gateState.ins[idx] || 0;
        const inLblColor = state.isDarkRender
            ? (state.isInteractive && inVal ? '#f87171' : '#ffffff')
            : (state.isInteractive && inVal ? '#dc2626' : '#4b5563');
        const l = createTextSprite(letters[idx] || `I${idx}`, inLblColor, 20, 0.6);
        l.position.set(xLeft - 0.45, 0.35, zIn);
        group.add(l);
    });

    return group;
}