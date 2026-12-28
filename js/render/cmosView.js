import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { getGateCMOSInfo, getGateInputOffsets, getGateTotalWidth, getGateControlPinLocal } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite, createWireSegment, addPolyline } from './primitives.js';

/**
 * Desenha um ponto sólido de junção (dot) onde dois ou mais condutores do mesmo sinal
 * se ligam eletricamente em "T" ou cruzamento ligado (nunca em cruzamentos isolados).
 */
function addJunctionDot(group, x, z, val, baseR = 0.088, yHeight = 0.115) {
    const r = getSignalRadius(val, baseR);
    const geo = new THREE.CylinderGeometry(r, r, 0.03, 14);
    const dot = new THREE.Mesh(geo, getSignalMat(val));
    dot.position.set(x, yHeight, z);
    dot.renderOrder = 4;
    group.add(dot);
}

/**
 * Terminal de ligação na fronteira exata da porta (entrada ou saída)
 * para garantir ligação visual e elétrica perfeita com os fios externos do Logisim.
 */
function addPortTerminal(group, x, z, val) {
    addJunctionDot(group, x, z, val, 0.095, 0.08);
}

/**
 * Desenha os barramentos horizontais de alimentação V_DD (topo) e GND (base)
 * atravessando toda a largura da porta, no estilo limpo das imagens de referência.
 */
function addPowerRails(group, xLeft, xRight, zVdd, zGnd) {
    const pad = 0.14;
    addPolyline(group, [{ x: xLeft + pad, z: zVdd }, { x: xRight - pad, z: zVdd }], 1, 0.044, 0.10, 3);
    addPolyline(group, [{ x: xLeft + pad, z: zGnd }, { x: xRight - pad, z: zGnd }], 0, 0.044, 0.10, 3);

    const theme = getActiveTheme();
    const vddColor = state.isInteractive ? theme.textHigh : theme.textPrimary;
    const gndColor = theme.textPrimary;

    const lblVdd = createTextSprite('VDD', vddColor, 20, 0.50);
    lblVdd.position.set(xLeft + 0.62, 0.42, zVdd - 0.30);
    lblVdd.renderOrder = 4;
    group.add(lblVdd);

    const lblGnd = createTextSprite('GND', gndColor, 20, 0.50);
    lblGnd.position.set(xLeft + 0.62, 0.42, zGnd + 0.30);
    lblGnd.renderOrder = 4;
    group.add(lblGnd);
}

/**
 * Garante matematicamente que todos os pontos ligados a um barramento vertical (busX)
 * ficam unidos sem falhas: a espinha vertical vai sempre de min(z) até max(z).
 */

/**
 * Calcula a altura exata da moldura CMOS para uma porta, garantindo consistência
 * entre a vista detalhada, o desvio de fios externos e a Vista Completa.
 */
export function getDetailedGateBoxHeight(comp, customInOffsets = null) {
    const info = getGateCMOSInfo(comp.name, comp.inputs);
    const inOffsets = customInOffsets || getGateInputOffsets(comp).map(o => o * SCALE);
    const extraLanes = Math.max(0, info.inputs - 1);
    const isXorType = comp.name === 'XOR Gate' || comp.name === 'XNOR Gate' || comp.name === 'Controlled Buffer';
    const maxAbsInZ = inOffsets.reduce((m, z) => Math.max(m, Math.abs(z)), 2.0);
    return isXorType ? 9.8 : Math.max(8.4, 7.8 + extraLanes * 0.65, maxAbsInZ * 2 + 2.0);
}

function connectVerticalBus(group, busX, points, val, baseR = 0.044) {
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

    const barThick = 0.088; // Espessura uniforme igual aos fios internos (2 * 0.044)
    const barH = 0.026;
    const gateH = 1.05 * scale;
    const chanH = 1.10 * scale;

    // Left Side: Gate vertical plate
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
        0.044,
        gateMat,
        0.11,
        3
    );
    if (leadMesh) g.add(leadMesh);

    // PMOS inversion bubble
    if (isPMOS) {
        const r = 0.11 * scale;
        const bGeo = new THREE.CylinderGeometry(r, r, barH + 0.01, 16);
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

    // Clear insulating gap (SiO2)
    const chanX = 0.18 * scale;
    const pinX = 0.44 * scale;
    const halfChan = chanH / 2;
    const stubY = 0.24 * scale;

    // Right Side: Channel vertical bar
    const chanBar = new THREE.Mesh(new THREE.BoxGeometry(barThick * (state.isInteractive && conducts ? 1.25 : 1), barH, chanH), chanMat);
    chanBar.position.set(chanX, 0.11, 0);
    chanBar.renderOrder = 3;
    g.add(chanBar);

    // Top step (─┘)
    const topHStep = new THREE.Mesh(new THREE.BoxGeometry(pinX - chanX + barThick, barH, barThick), chanMat);
    topHStep.position.set((chanX + pinX) / 2, 0.11, -halfChan);
    topHStep.renderOrder = 3;
    g.add(topHStep);
    const topVStub = new THREE.Mesh(new THREE.BoxGeometry(barThick, barH, stubY), chanMat);
    topVStub.position.set(pinX, 0.11, -halfChan - stubY / 2);
    topVStub.renderOrder = 3;
    g.add(topVStub);

    // Bottom step (─┐)
    const botHStep = new THREE.Mesh(new THREE.BoxGeometry(pinX - chanX + barThick, barH, barThick), chanMat);
    botHStep.position.set((chanX + pinX) / 2, 0.11, halfChan);
    botHStep.renderOrder = 3;
    g.add(botHStep);
    const botVStub = new THREE.Mesh(new THREE.BoxGeometry(barThick, barH, stubY), chanMat);
    botVStub.position.set(pinX, 0.11, halfChan + stubY / 2);
    botVStub.renderOrder = 3;
    g.add(botVStub);

    // Etiqueta do sinal que controla o transístor (ex: A, ~A, B, ~B)
    const rawSig = (meta.inputName || (isPMOS ? 'P' : 'N')).replace(/¬/g, '~');
    const theme = getActiveTheme();
    const tagColor = state.isInteractive ? (conducts ? theme.textHigh : theme.textSecondary) : theme.textPrimary;
    const tag = createTextSprite(rawSig, tagColor, 24, Math.max(0.38, 0.56 * scale));
    tag.position.set(pinX + 0.28 + (rawSig.length > 2 ? 0.14 : 0), 0.35, 0);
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

export function buildDetailedCMOSGate(comp, gateFullId = null, detectedOffsets = null) {
    const group = new THREE.Group();
    const resolvedId = gateFullId || `root/${comp.id}`;
    const isSwitching = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.lastChangedGates.has(resolvedId);
    const isPending = state.isInteractive && state.isSlowMo && state.simulator && state.simulator.pendingGates.has(resolvedId);
    const info = getGateCMOSInfo(comp.name, comp.inputs);
    const gateState = state.simulator ? state.simulator.getGateState(resolvedId) : { ins: [], out: 0 };
    const totalW = getGateTotalWidth(comp) * SCALE;
    const inOffsets = (detectedOffsets && detectedOffsets.length === info.inputs) ? detectedOffsets : getGateInputOffsets(comp).map(o => o * SCALE);
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

    const xLeft = -totalW;
    const xRight = 0;
    const nIn = info.inputs;
    const boxH = getDetailedGateBoxHeight(comp, inOffsets);
    const zTop = -boxH / 2;
    const zBot = boxH / 2;
    const zVdd = zTop + 0.62;
    const zGnd = zBot - 0.62;

    // Layer 2: Almost opaque white CAD Frame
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
        const theme = getActiveTheme();
        const badgeColor = isSwitching ? theme.textHigh : theme.textSecondary;
        const badge = createTextSprite(isSwitching ? 'COMUTOU (Δ)' : 'A PROP...', badgeColor, 18, 0.56);
        badge.position.set(-totalW / 2, 0.48, zTop - 0.36);
        badge.renderOrder = 5;
        group.add(badge);
    }

    // Barramentos horizontais VDD (topo) e GND (base)
    addPowerRails(group, xLeft, xRight, zVdd, zGnd);

    const cx = -totalW / 2;

    // -----------------------------------------------------------------
    // NOT GATE (Inversor clássico entre barramentos VDD e GND)
    // -----------------------------------------------------------------
    if (comp.name === 'NOT Gate') {
        const aVal = gateState.ins[0] || 0;
        const outVal = gateState.out;
        const p1 = buildTransistorDia('PMOS', cx + 0.12, -1.25, 0.70, aVal, { comp, label: 'PMOS Q1 (Pull-Up)', inputName: 'A' });
        const n1 = buildTransistorDia('NMOS', cx + 0.12,  1.25, 0.70, aVal, { comp, label: 'NMOS Q2 (Pull-Down)', inputName: 'A' });
        group.add(p1.group, n1.group);

        addPolyline(group, [{ x: p1.topPin.x, z: zVdd }, p1.topPin], 1);
        addJunctionDot(group, p1.topPin.x, zVdd, 1, 0.075);
        addPolyline(group, [n1.botPin, { x: n1.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, n1.botPin.x, zGnd, 0, 0.075);

        addPolyline(group, [p1.botPin, n1.topPin], outVal);
        addPolyline(group, [{ x: p1.botPin.x, z: 0 }, { x: xRight, z: 0 }], outVal);
        addJunctionDot(group, p1.botPin.x, 0, outVal);

        const busX = p1.gatePin.x - 0.22;
        connectVerticalBus(group, busX, [{ x: xLeft, z: 0 }, p1.gatePin, n1.gatePin], aVal);
    }
    // -----------------------------------------------------------------
    // BUFFER (2 Inversores lado a lado entre barramentos VDD e GND)
    // -----------------------------------------------------------------
    else if (comp.name === 'Buffer') {
        const aVal = gateState.ins[0] || 0;
        const midVal = aVal ? 0 : 1;
        const outVal = gateState.out;

        const p1 = buildTransistorDia('PMOS', cx - 0.72, -1.25, 0.56, aVal, { comp, label: 'PMOS Estágio 1', inputName: 'A' });
        const n1 = buildTransistorDia('NMOS', cx - 0.72,  1.25, 0.56, aVal, { comp, label: 'NMOS Estágio 1', inputName: 'A' });
        const p2 = buildTransistorDia('PMOS', cx + 0.72, -1.25, 0.56, midVal, { comp, label: 'PMOS Estágio 2', inputName: '¬A' });
        const n2 = buildTransistorDia('NMOS', cx + 0.72,  1.25, 0.56, midVal, { comp, label: 'NMOS Estágio 2', inputName: '¬A' });
        group.add(p1.group, n1.group, p2.group, n2.group);

        [p1, p2].forEach((p) => {
            addPolyline(group, [{ x: p.topPin.x, z: zVdd }, p.topPin], 1);
            addJunctionDot(group, p.topPin.x, zVdd, 1, 0.072);
        });
        [n1, n2].forEach((n) => {
            addPolyline(group, [n.botPin, { x: n.botPin.x, z: zGnd }], 0);
            addJunctionDot(group, n.botPin.x, zGnd, 0, 0.072);
        });

        connectVerticalBus(group, p1.gatePin.x - 0.18, [{ x: xLeft, z: 0 }, p1.gatePin, n1.gatePin], aVal);
        addPolyline(group, [p1.botPin, n1.topPin], midVal);
        connectVerticalBus(group, p2.gatePin.x - 0.16, [{ x: p1.botPin.x, z: 0 }, p2.gatePin, n2.gatePin], midVal);
        addJunctionDot(group, p1.botPin.x, 0, midVal);
        addPolyline(group, [p2.botPin, n2.topPin], outVal);
        addPolyline(group, [{ x: p2.botPin.x, z: 0 }, { x: xRight, z: 0 }], outVal);
        addJunctionDot(group, p2.botPin.x, 0, outVal);
    }
    // -----------------------------------------------------------------
    // CONTROLLED BUFFER / TRI-STATE BUFFER (8T CMOS:
    // Inv(A) + Inv(EN) + Estágio de Saída Tri-State em pilha 2 PMOS + 2 NMOS)
    // -----------------------------------------------------------------
    else if (comp.name === 'Controlled Buffer') {
        const aVal = gateState.ins[0] === 1 ? 1 : 0;
        const enVal = gateState.ins[1] === 1 ? 1 : 0;
        const naVal = aVal ? 0 : 1;
        const nenVal = enVal ? 0 : 1;
        const outVal = gateState.out;
        const tScale = 0.44;

        const colA   = xLeft + totalW * 0.24;
        const colEn  = xLeft + totalW * 0.50;
        const colOut = xLeft + totalW * 0.78;

        // 1) Inversor de Entrada A -> ¬A
        const pInvA = buildTransistorDia('PMOS', colA, -1.65, tScale, aVal, { comp, label: 'PMOS Inv(A)', inputName: 'A' });
        const nInvA = buildTransistorDia('NMOS', colA,  1.65, tScale, aVal, { comp, label: 'NMOS Inv(A)', inputName: 'A' });
        group.add(pInvA.group, nInvA.group);
        addPolyline(group, [{ x: pInvA.topPin.x, z: zVdd }, pInvA.topPin], 1);
        addJunctionDot(group, pInvA.topPin.x, zVdd, 1, 0.068);
        addPolyline(group, [nInvA.botPin, { x: nInvA.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, nInvA.botPin.x, zGnd, 0, 0.068);
        addPolyline(group, [pInvA.botPin, nInvA.topPin], naVal);
        connectVerticalBus(group, pInvA.gatePin.x - 0.14, [{ x: xLeft, z: 0 }, pInvA.gatePin, nInvA.gatePin], aVal);

        // 2) Inversor de Controlo EN -> ¬EN
        const pInvEn = buildTransistorDia('PMOS', colEn, -1.65, tScale, enVal, { comp, label: 'PMOS Inv(EN)', inputName: 'EN' });
        const nInvEn = buildTransistorDia('NMOS', colEn,  1.65, tScale, enVal, { comp, label: 'NMOS Inv(EN)', inputName: 'EN' });
        group.add(pInvEn.group, nInvEn.group);
        addPolyline(group, [{ x: pInvEn.topPin.x, z: zVdd }, pInvEn.topPin], 1);
        addJunctionDot(group, pInvEn.topPin.x, zVdd, 1, 0.068);
        addPolyline(group, [nInvEn.botPin, { x: nInvEn.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, nInvEn.botPin.x, zGnd, 0, 0.068);
        addPolyline(group, [pInvEn.botPin, nInvEn.topPin], nenVal);

        // Terminal EN na borda inferior (ou superior se control="left")
        const ctrlLocal = getGateControlPinLocal(comp);
        const enEdgeZ = (ctrlLocal && ctrlLocal.ly < 0) ? zTop : zBot;
        const enBusX = pInvEn.gatePin.x - 0.14;
        connectVerticalBus(group, enBusX, [{ x: cx, z: enEdgeZ }, pInvEn.gatePin, nInvEn.gatePin], enVal);
        addPortTerminal(group, cx, enEdgeZ, enVal);
        const theme = getActiveTheme();
        const enLbl = createTextSprite('EN', (state.isInteractive && enVal) ? theme.textHigh : theme.textPrimary, 18, 0.50);
        enLbl.position.set(cx + 0.45, 0.35, enEdgeZ + (enEdgeZ > 0 ? 0.35 : -0.35));
        group.add(enLbl);

        // 3) Estágio de Saída Tri-State em pilha:
        //    PMOS(¬EN) em série com PMOS(¬A) no Pull-Up
        //    NMOS(¬A) em série com NMOS(EN) no Pull-Down
        const pEn = buildTransistorDia('PMOS', colOut, -2.35, tScale, nenVal, { comp, label: 'PMOS Enable (¬EN)', inputName: '¬EN' });
        const pA  = buildTransistorDia('PMOS', colOut, -1.05, tScale, naVal,  { comp, label: 'PMOS Data (¬A)',    inputName: '¬A' });
        const nA  = buildTransistorDia('NMOS', colOut,  1.05, tScale, naVal,  { comp, label: 'NMOS Data (¬A)',    inputName: '¬A' });
        const nEn = buildTransistorDia('NMOS', colOut,  2.35, tScale, enVal,  { comp, label: 'NMOS Enable (EN)',  inputName: 'EN' });
        group.add(pEn.group, pA.group, nA.group, nEn.group);

        addPolyline(group, [{ x: pEn.topPin.x, z: zVdd }, pEn.topPin], 1);
        addJunctionDot(group, pEn.topPin.x, zVdd, 1, 0.068);
        addPolyline(group, [pEn.botPin, pA.topPin], pEn.conducts ? 1 : 'Z');
        addPolyline(group, [pA.botPin, nA.topPin], outVal);
        addPolyline(group, [nA.botPin, nEn.topPin], nEn.conducts ? 0 : 'Z');
        addPolyline(group, [nEn.botPin, { x: nEn.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, nEn.botPin.x, zGnd, 0, 0.068);

        // Ligar ¬A às Gates de pA e nA
        const naBusX = pA.gatePin.x - 0.14;
        connectVerticalBus(group, naBusX, [{ x: pInvA.botPin.x, z: 0 }, pA.gatePin, nA.gatePin], naVal);
        addJunctionDot(group, pInvA.botPin.x, 0, naVal, 0.072);

        // Ligar ¬EN à Gate de pEn e EN à Gate de nEn
        addPolyline(group, [{ x: pInvEn.botPin.x, z: 0 }, { x: pInvEn.botPin.x + 0.14, z: 0 }, { x: pInvEn.botPin.x + 0.14, z: pEn.gatePin.z }, pEn.gatePin], nenVal);
        addJunctionDot(group, pInvEn.botPin.x, 0, nenVal, 0.072);
        addPolyline(group, [{ x: enBusX, z: nEn.gatePin.z }, nEn.gatePin], enVal);
        addJunctionDot(group, enBusX, nEn.gatePin.z, enVal, 0.072);

        // Saída Y (pode ser 0, 1, Z ou E)
        addPolyline(group, [{ x: pA.botPin.x, z: 0 }, { x: xRight, z: 0 }], outVal);
        addJunctionDot(group, pA.botPin.x, 0, outVal);
    }
    // -----------------------------------------------------------------
    // NAND GATE & AND GATE (PMOS em paralelo ligados a VDD;
    // NMOS em série empilhados sob o PMOS direito ligados a GND;
    // AND adiciona inversor NOT à direita ligado a VDD/GND)
    // -----------------------------------------------------------------
    else if (comp.name === 'NAND Gate' || comp.name === 'AND Gate') {
        const isAND = comp.name === 'AND Gate';
        const n = info.inputs;
        const nandOut = isAND ? (gateState.out ? 0 : 1) : gateState.out;
        const stageRight = isAND ? -1.75 : xRight;
        const leftMargin = 0.55;
        const availW = (stageRight - 0.45) - (xLeft + leftMargin);
        const pSpacing = n > 1 ? Math.min(1.65, availW / n) : 1.4;
        const tScale = Math.min(0.64, Math.max(0.42, pSpacing * 0.40));
        const pStartX = xLeft + leftMargin + 0.55;
        const pmosZ = zVdd + 1.25;
        const pJoinZ = pmosZ + 0.85;

        // PMOS em paralelo ligados diretamente ao barramento VDD superior
        const pmosList = [];
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('PMOS', pStartX + i * pSpacing, pmosZ, tScale, inVal, {
                comp, label: `PMOS Q${i + 1} (Pull-Up ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            pmosList.push(t);
            addPolyline(group, [{ x: t.topPin.x, z: zVdd }, t.topPin], 1);
            addJunctionDot(group, t.topPin.x, zVdd, 1, 0.072);
            addPolyline(group, [t.botPin, { x: t.botPin.x, z: pJoinZ }], nandOut);
        }

        // Coluna principal dos NMOS em série: diretamente sob o ÚLTIMO PMOS (como nas imagens NAND/AND)
        const rightColX = pStartX + (n - 1) * pSpacing;
        const rightPinX = pmosList[n - 1].botPin.x;
        if (n > 1) {
            addPolyline(group, [{ x: pmosList[0].botPin.x, z: pJoinZ }, { x: rightPinX, z: pJoinZ }], nandOut);
            for (let i = 1; i < n; i++) {
                addJunctionDot(group, pmosList[i].botPin.x, pJoinZ, nandOut, 0.078);
            }
        }

        const nmosList = [];
        const nStartZ = Math.max(0.75, pJoinZ + 1.15);
        const nStepZ = Math.min(1.42, (zGnd - 0.85 - nStartZ) / Math.max(1, n - 0.35));
        const nScale = Math.min(tScale, 0.58);
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('NMOS', rightColX, nStartZ + i * nStepZ, nScale, inVal, {
                comp, label: `NMOS Q${n + i + 1} (Pull-Down ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            nmosList.push(t);
        }
        for (let i = 0; i < n; i++) {
            const t = nmosList[i];
            if (i === 0) {
                addPolyline(group, [{ x: rightPinX, z: pJoinZ }, t.topPin], nandOut);
            } else {
                let pathFromTop = (nandOut === 1);
                for (let k = 0; k < i; k++) if (!nmosList[k].conducts) pathFromTop = false;
                addPolyline(group, [nmosList[i - 1].botPin, t.topPin], pathFromTop ? 1 : 0);
            }
            if (i === n - 1) {
                addPolyline(group, [t.botPin, { x: t.botPin.x, z: zGnd }], 0);
                addJunctionDot(group, t.botPin.x, zGnd, 0, 0.072);
            }
        }

        // Encaminhamento das entradas (cada entrada liga ao seu PMOS[i] e NMOS[i] via corredor dedicado)
        inOffsets.forEach((zIn, i) => {
            if (i >= n) return;
            const inVal = gateState.ins[i] || 0;
            const pTarget = pmosList[i];
            const nTarget = nmosList[i];
            const busX = pTarget.gatePin.x - 0.16;

            connectVerticalBus(group, busX, [
                { x: xLeft, z: zIn },
                pTarget.gatePin,
                nTarget.gatePin
            ], inVal);
        });

        const midOutZ = (pJoinZ + nmosList[0].topPin.z) / 2;
        if (!isAND) {
            addPolyline(group, [
                { x: rightPinX, z: midOutZ },
                { x: rightPinX + 0.25, z: midOutZ },
                { x: rightPinX + 0.25, z: 0 },
                { x: xRight, z: 0 }
            ], nandOut);
            addJunctionDot(group, rightPinX, midOutZ, nandOut);
        } else {
            // Estágio inversor NOT do AND ligado aos mesmos barramentos VDD e GND
            const invX = xRight - 0.82;
            const pInv = buildTransistorDia('PMOS', invX, -1.15, 0.54, nandOut, { comp, label: 'PMOS Inversor', inputName: 'NAND' });
            const nInv = buildTransistorDia('NMOS', invX,  1.15, 0.54, nandOut, { comp, label: 'NMOS Inversor', inputName: 'NAND' });
            group.add(pInv.group, nInv.group);

            addPolyline(group, [{ x: pInv.topPin.x, z: zVdd }, pInv.topPin], 1);
            addJunctionDot(group, pInv.topPin.x, zVdd, 1, 0.072);
            addPolyline(group, [nInv.botPin, { x: nInv.botPin.x, z: zGnd }], 0);
            addJunctionDot(group, nInv.botPin.x, zGnd, 0, 0.072);

            addPolyline(group, [pInv.botPin, nInv.topPin], gateState.out);
            addPolyline(group, [{ x: pInv.botPin.x, z: 0 }, { x: xRight, z: 0 }], gateState.out);
            addJunctionDot(group, pInv.botPin.x, 0, gateState.out);

            const invBusX = pInv.gatePin.x - 0.16;
            connectVerticalBus(group, invBusX, [
                { x: rightPinX, z: midOutZ },
                pInv.gatePin,
                nInv.gatePin
            ], nandOut);
            addJunctionDot(group, rightPinX, midOutZ, nandOut);
        }
    }
    // -----------------------------------------------------------------
    // NOR GATE & OR GATE (PMOS em série na coluna direita ligados a VDD;
    // NMOS em paralelo na base ligados a GND; OR adiciona inversor NOT)
    // -----------------------------------------------------------------
    else if (comp.name === 'NOR Gate' || comp.name === 'OR Gate') {
        const isOR = comp.name === 'OR Gate';
        const n = info.inputs;
        const norOut = isOR ? (gateState.out ? 0 : 1) : gateState.out;
        const stageRight = isOR ? -1.75 : xRight;
        const leftMargin = 0.55;
        const availW = (stageRight - 0.45) - (xLeft + leftMargin);
        const nSpacing = n > 1 ? Math.min(1.65, availW / n) : 1.4;
        const tScale = Math.min(0.64, Math.max(0.42, nSpacing * 0.40));
        const nStartX = xLeft + leftMargin + 0.55;
        const rightColX = nStartX + (n - 1) * nSpacing;
        const nmosZ = zGnd - 1.25;
        const nJoinZ = nmosZ - 0.85;

        // PMOS em série na coluna direita (como nas imagens NOR/OR)
        const pmosList = [];
        const pStartZ = zVdd + 1.00;
        const pStepZ = Math.min(1.42, (nJoinZ - 1.05 - pStartZ) / Math.max(1, n - 0.35));
        const pScale = Math.min(tScale, 0.58);
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('PMOS', rightColX, pStartZ + i * pStepZ, pScale, inVal, {
                comp, label: `PMOS Q${i + 1} (Pull-Up ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            pmosList.push(t);
        }
        for (let i = 0; i < n; i++) {
            const t = pmosList[i];
            if (i === 0) {
                addPolyline(group, [{ x: t.topPin.x, z: zVdd }, t.topPin], 1);
                addJunctionDot(group, t.topPin.x, zVdd, 1, 0.072);
            } else {
                let pathFromVdd = true;
                for (let k = 0; k < i; k++) if (!pmosList[k].conducts) pathFromVdd = false;
                addPolyline(group, [pmosList[i - 1].botPin, t.topPin], pathFromVdd ? 1 : 0);
            }
        }

        // NMOS em paralelo na base ligados diretamente ao barramento GND inferior
        const nmosList = [];
        for (let i = 0; i < n; i++) {
            const inVal = gateState.ins[i] || 0;
            const t = buildTransistorDia('NMOS', nStartX + i * nSpacing, nmosZ, tScale, inVal, {
                comp, label: `NMOS Q${n + i + 1} (Pull-Down ${letters[i]})`, inputName: letters[i]
            });
            group.add(t.group);
            nmosList.push(t);
            addPolyline(group, [t.botPin, { x: t.botPin.x, z: zGnd }], 0);
            addJunctionDot(group, t.botPin.x, zGnd, 0, 0.072);
            addPolyline(group, [{ x: t.topPin.x, z: nJoinZ }, t.topPin], norOut);
        }

        const rightPinX = nmosList[n - 1].topPin.x;
        if (n > 1) {
            addPolyline(group, [{ x: nmosList[0].topPin.x, z: nJoinZ }, { x: rightPinX, z: nJoinZ }], norOut);
            for (let i = 1; i < n; i++) {
                addJunctionDot(group, nmosList[i].topPin.x, nJoinZ, norOut, 0.078);
            }
        }
        addPolyline(group, [pmosList[n - 1].botPin, { x: rightPinX, z: nJoinZ }], norOut);

        // Encaminhamento das entradas (como nas imagens NOR/OR:
        // In1 (A) liga ao PMOS superior e desce ao NMOS direito;
        // In2 (B) liga ao PMOS inferior e desce ao NMOS esquerdo)
        inOffsets.forEach((zIn, i) => {
            if (i >= n) return;
            const inVal = gateState.ins[i] || 0;
            const pTarget = pmosList[i];
            const nTarget = nmosList[n - 1 - i];
            const busX = nTarget.gatePin.x - 0.16;

            connectVerticalBus(group, busX, [
                { x: xLeft, z: zIn },
                pTarget.gatePin,
                nTarget.gatePin
            ], inVal);
        });

        const midOutZ = (pmosList[n - 1].botPin.z + nJoinZ) / 2;
        if (!isOR) {
            addPolyline(group, [
                { x: rightPinX, z: midOutZ },
                { x: rightPinX + 0.25, z: midOutZ },
                { x: rightPinX + 0.25, z: 0 },
                { x: xRight, z: 0 }
            ], norOut);
            addJunctionDot(group, rightPinX, midOutZ, norOut);
        } else {
            // Estágio inversor NOT do OR ligado aos mesmos barramentos VDD e GND
            const invX = xRight - 0.82;
            const pInv = buildTransistorDia('PMOS', invX, -1.15, 0.54, norOut, { comp, label: 'PMOS Inversor', inputName: 'NOR' });
            const nInv = buildTransistorDia('NMOS', invX,  1.15, 0.54, norOut, { comp, label: 'NMOS Inversor', inputName: 'NOR' });
            group.add(pInv.group, nInv.group);

            addPolyline(group, [{ x: pInv.topPin.x, z: zVdd }, pInv.topPin], 1);
            addJunctionDot(group, pInv.topPin.x, zVdd, 1, 0.072);
            addPolyline(group, [nInv.botPin, { x: nInv.botPin.x, z: zGnd }], 0);
            addJunctionDot(group, nInv.botPin.x, zGnd, 0, 0.072);

            addPolyline(group, [pInv.botPin, nInv.topPin], gateState.out);
            addPolyline(group, [{ x: pInv.botPin.x, z: 0 }, { x: xRight, z: 0 }], gateState.out);
            addJunctionDot(group, pInv.botPin.x, 0, gateState.out);

            const invBusX = pInv.gatePin.x - 0.16;
            connectVerticalBus(group, invBusX, [
                { x: rightPinX, z: midOutZ },
                pInv.gatePin,
                nInv.gatePin
            ], norOut);
            addJunctionDot(group, rightPinX, midOutZ, norOut);
        }
    }
    // -----------------------------------------------------------------
    // XOR / XNOR GATE (12T Static CMOS ligado aos barramentos VDD e GND)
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
        const tScale = 0.42;

        const railZ = {
            A:  zVdd + 0.28,
            nA: zVdd + 0.54,
            nB: zGnd - 0.54,
            B:  zGnd - 0.28
        };

        const leftBusA = xLeft + 0.26;
        const leftBusB = xLeft + 0.52;
        const colStart = xLeft + 1.25;
        const colStep = (xRight - 0.75 - colStart) / 3;
        const colX = [0, 1, 2, 3].map(i => colStart + i * colStep);

        const pInvA = buildTransistorDia('PMOS', colX[0], -1.65, tScale, a, { comp, label: 'PMOS Inv(A)', inputName: 'A' });
        const nInvA = buildTransistorDia('NMOS', colX[0],  1.65, tScale, a, { comp, label: 'NMOS Inv(A)', inputName: 'A' });
        group.add(pInvA.group, nInvA.group);
        addPolyline(group, [{ x: pInvA.topPin.x, z: zVdd }, pInvA.topPin], 1);
        addJunctionDot(group, pInvA.topPin.x, zVdd, 1, 0.068);
        addPolyline(group, [nInvA.botPin, { x: nInvA.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, nInvA.botPin.x, zGnd, 0, 0.068);
        addPolyline(group, [pInvA.botPin, nInvA.topPin], na);

        connectVerticalBus(group, leftBusA, [
            { x: xLeft, z: zInA },
            pInvA.gatePin,
            nInvA.gatePin,
            { x: leftBusA, z: railZ.A }
        ], a);

        const naTapX = pInvA.botPin.x + 0.16;
        addPolyline(group, [
            { x: pInvA.botPin.x, z: 0 },
            { x: naTapX, z: 0 },
            { x: naTapX, z: railZ.nA }
        ], na);
        addJunctionDot(group, pInvA.botPin.x, 0, na, 0.075);

        const pInvB = buildTransistorDia('PMOS', colX[1], -1.65, tScale, b, { comp, label: 'PMOS Inv(B)', inputName: 'B' });
        const nInvB = buildTransistorDia('NMOS', colX[1],  1.65, tScale, b, { comp, label: 'NMOS Inv(B)', inputName: 'B' });
        group.add(pInvB.group, nInvB.group);
        addPolyline(group, [{ x: pInvB.topPin.x, z: zVdd }, pInvB.topPin], 1);
        addJunctionDot(group, pInvB.topPin.x, zVdd, 1, 0.068);
        addPolyline(group, [nInvB.botPin, { x: nInvB.botPin.x, z: zGnd }], 0);
        addJunctionDot(group, nInvB.botPin.x, zGnd, 0, 0.068);
        addPolyline(group, [pInvB.botPin, nInvB.topPin], nb);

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

        const nbTapX = pInvB.botPin.x + 0.16;
        addPolyline(group, [
            { x: pInvB.botPin.x, z: 0 },
            { x: nbTapX, z: 0 },
            { x: nbTapX, z: railZ.nB }
        ], nb);
        addJunctionDot(group, pInvB.botPin.x, 0, nb, 0.075);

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
            const pT = buildTransistorDia('PMOS', x, -2.25, tScale, sigVal[br.pTop], { comp, label: `PMOS R${idx+1}a (${sigLbl[br.pTop]})`, inputName: sigLbl[br.pTop] });
            const pB = buildTransistorDia('PMOS', x, -1.00, tScale, sigVal[br.pBot], { comp, label: `PMOS R${idx+1}b (${sigLbl[br.pBot]})`, inputName: sigLbl[br.pBot] });
            const nT = buildTransistorDia('NMOS', x,  1.00, tScale, sigVal[br.nTop], { comp, label: `NMOS R${idx+1}a (${sigLbl[br.nTop]})`, inputName: sigLbl[br.nTop] });
            const nB = buildTransistorDia('NMOS', x,  2.25, tScale, sigVal[br.nBot], { comp, label: `NMOS R${idx+1}b (${sigLbl[br.nBot]})`, inputName: sigLbl[br.nBot] });
            group.add(pT.group, pB.group, nT.group, nB.group);

            addPolyline(group, [{ x: pT.topPin.x, z: zVdd }, pT.topPin], 1);
            addJunctionDot(group, pT.topPin.x, zVdd, 1, 0.068);
            addPolyline(group, [pT.botPin, pB.topPin], pT.conducts ? 1 : 0);
            addPolyline(group, [pB.botPin, nT.topPin], outVal);
            addPolyline(group, [nT.botPin, nB.topPin], (outVal && nT.conducts) ? 1 : 0);
            addPolyline(group, [nB.botPin, { x: nB.botPin.x, z: zGnd }], 0);
            addJunctionDot(group, nB.botPin.x, zGnd, 0, 0.068);
            coreOutPins.push(pB.botPin.x);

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
                ], sigVal[sig], 0.044);
            });
        });

        addPolyline(group, [{ x: leftBusA, z: railZ.A },  { x: railMaxX.A,  z: railZ.A  }], a,  0.038);
        addPolyline(group, [{ x: naTapX,   z: railZ.nA }, { x: railMaxX.nA, z: railZ.nA }], na, 0.044);
        addPolyline(group, [{ x: leftBusB, z: railZ.B },  { x: railMaxX.B,  z: railZ.B  }], b,  0.038);
        addPolyline(group, [{ x: nbTapX,   z: railZ.nB }, { x: railMaxX.nB, z: railZ.nB }], nb, 0.044);

        ['A', 'nA', 'B', 'nB'].forEach((sig) => {
            const seenX = [];
            railTaps[sig].forEach((tx) => {
                if (tx < railMaxX[sig] - 0.01 && !seenX.some(x => Math.abs(x - tx) < 0.01)) {
                    seenX.push(tx);
                    addJunctionDot(group, tx, railZ[sig], sigVal[sig], 0.072);
                }
            });
        });

        addPolyline(group, [{ x: coreOutPins[0], z: 0 }, { x: xRight, z: 0 }], outVal);
        coreOutPins.forEach((ox) => addJunctionDot(group, ox, 0, outVal, 0.078));
    }

    // Terminais de entrada e saída na fronteira exata da porta
    inOffsets.forEach((zIn, idx) => {
        const inVal = gateState.ins[idx] || 0;
        addPortTerminal(group, xLeft, zIn, inVal);
        const theme = getActiveTheme();
        const inLblColor = (state.isInteractive && inVal) ? theme.textHigh : theme.textPrimary;
        const l = createTextSprite(letters[idx] || `I${idx}`, inLblColor, 20, 0.6);
        l.position.set(xLeft - 0.45, 0.35, zIn);
        group.add(l);
    });
    addPortTerminal(group, xRight, 0, gateState.out);

    return group;
}