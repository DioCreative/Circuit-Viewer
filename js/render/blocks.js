import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import {
    getCircuitByName,
    getSubcircuitSpec,
    getGateCMOSInfo,
    getGateTotalWidth,
    getFacingRotationY
} from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite, createWireSegment, addPolyline } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { computeStats } from '../ui/stats.js';
import { getClockConfig, isClockRunning } from '../ui/clockManager.js';

function addTerminalDot(group, x, z, val, baseR = 0.095) {
    const r = getSignalRadius(val, baseR);
    const geo = new THREE.CylinderGeometry(r, r, 0.032, 14);
    const dot = new THREE.Mesh(geo, getSignalMat(val));
    dot.position.set(x, 0.08, z);
    dot.renderOrder = 4;
    group.add(dot);
}

/**
 * Vista Simples: Bloco fechado (chip DIP) com os pinos exatamente nas coordenadas
 * reais detetadas do ficheiro .circ do Logisim.
 */
export function buildSubcircuitBlock(comp) {
    const group = new THREE.Group();
    const subCirc = getCircuitByName(comp.name, comp);
    const spec = getSubcircuitSpec(subCirc, comp);
    const stats = computeStats(subCirc);

    const w = spec.width * SCALE;
    const minZ = (spec.minY !== undefined ? spec.minY : -15) * SCALE;
    const maxZ = (spec.maxY !== undefined ? spec.maxY : (spec.height - 15)) * SCALE;
    const h = Math.max(2.6, maxZ - minZ);
    const centerZ = (minZ + maxZ) / 2;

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
    const compact = w < 4.5;
    const title = createTextSprite(comp.name, theme.textPrimary, compact ? 20 : 26, compact ? 0.65 : 0.95);
    title.position.set(-w / 2, 0.55, centerZ - (compact ? 0.35 : 0.55));
    title.renderOrder = 4;
    group.add(title);

    const subInfo = createTextSprite(`${stats.totalGates}P · ${stats.totalTransistors}T`, theme.textSecondary, compact ? 16 : 20, compact ? 0.48 : 0.68);
    subInfo.position.set(-w / 2, 0.55, centerZ + (compact ? 0.40 : 0.55));
    subInfo.renderOrder = 4;
    group.add(subInfo);

    // Terminais exatos dos pinos na fronteira do chip
    spec.inputs.forEach((p) => {
        const px = p.localX * SCALE;
        const pz = p.localY * SCALE;
        addTerminalDot(group, px, pz, 0, 0.085);
        if (!compact && p.label) {
            const lbl = createTextSprite(p.label, theme.textPrimary, 18, 0.50);
            lbl.position.set(px + 0.55, 0.55, pz);
            lbl.renderOrder = 4;
            group.add(lbl);
        }
    });
    spec.outputs.forEach((p) => {
        const px = p.localX * SCALE;
        const pz = p.localY * SCALE;
        addTerminalDot(group, px, pz, 0, 0.085);
        if (!compact && p.label) {
            const lbl = createTextSprite(p.label, theme.textPrimary, 18, 0.50);
            lbl.position.set(px - 0.55, 0.55, pz);
            lbl.renderOrder = 4;
            group.add(lbl);
        }
    });

    return group;
}

/**
 * Vista Detalhada (Nível 1 de Expansão):
 * Expande um sub-circuito para mostrar o circuito menor por dentro (portas lógicas + fios)
 * dentro de uma moldura CAD limpa, devolvendo as posições exatas dos novos terminais
 * para o renderer.js reencaminhar os cabos do circuito pai sem sobreposições.
 */
export function buildExpandedSubcircuitBlock(comp, maxFrameH = null) {
    const group = new THREE.Group();
    const subCirc = getCircuitByName(comp.name, comp);
    const spec = getSubcircuitSpec(subCirc, comp);
    const stats = computeStats(subCirc);
    const theme = getActiveTheme();

    if (!subCirc) {
        return { group: buildSubcircuitBlock(comp), box: null, portMap: [] };
    }

    // 1. Calcular a caixa envolvente do circuito interior (em unidades Three.js)
    let inMinX = Infinity, inMaxX = -Infinity, inMinZ = Infinity, inMaxZ = -Infinity;
    const expandBounds = (x, z) => {
        if (x < inMinX) inMinX = x;
        if (x > inMaxX) inMaxX = x;
        if (z < inMinZ) inMinZ = z;
        if (z > inMaxZ) inMaxZ = z;
    };

    (subCirc.wires || []).forEach((w) => {
        expandBounds(w.from.x * SCALE, w.from.y * SCALE);
        expandBounds(w.to.x * SCALE, w.to.y * SCALE);
    });
    (subCirc.comps || []).forEach((c) => {
        if (c.name === 'Text') return;
        const cx = c.loc.x * SCALE;
        const cz = c.loc.y * SCALE;
        expandBounds(cx, cz);
        const info = getGateCMOSInfo(c.name, c.inputs);
        if (info.isGate) {
            const gw = getGateTotalWidth(c) * SCALE;
            expandBounds(cx - gw, cz - 2.2);
            expandBounds(cx, cz + 2.2);
        }
    });

    if (!isFinite(inMinX)) {
        inMinX = -5; inMaxX = 5; inMinZ = -4; inMaxZ = 4;
    }

    const innerW = Math.max(8, inMaxX - inMinX);
    const innerH = Math.max(6, inMaxZ - inMinZ);
    const innerCx = (inMinX + inMaxX) / 2;
    const innerCz = (inMinZ + inMaxZ) / 2;

    // Escala confortável para o circuito menor caber limpo no lugar do chip
    // Se houver sub-circuitos vizinhos na vertical, reduz proporcionalmente para garantir margem mínima
    let innerScale = Math.min(0.62, Math.max(0.38, 13.0 / Math.max(innerW, 1)));
    let padX = 1.6;
    let padZ = 1.6;
    if (typeof maxFrameH === 'number' && maxFrameH > 2.2) {
        const rawH = innerH * innerScale + padZ * 2;
        if (rawH > maxFrameH) {
            padZ = Math.max(0.55, Math.min(1.2, maxFrameH * 0.14));
            const availInnerH = Math.max(1.2, maxFrameH - padZ * 2);
            innerScale = Math.min(innerScale, availInnerH / Math.max(innerH, 1));
            padX = Math.max(0.9, padX * (innerScale / 0.45));
        }
    }
    const frameW = innerW * innerScale + padX * 2;
    const frameH = innerH * innerScale + padZ * 2;

    // Centrar a moldura expandida sobre o centro do chip original
    const origW = spec.width * SCALE;
    const origMinZ = (spec.minY !== undefined ? spec.minY : -15) * SCALE;
    const origMaxZ = (spec.maxY !== undefined ? spec.maxY : 15) * SCALE;
    const origCenterX = -origW / 2;
    const origCenterZ = (origMinZ + origMaxZ) / 2;

    const xLeft = origCenterX - frameW / 2;
    const xRight = origCenterX + frameW / 2;
    const zTop = origCenterZ - frameH / 2;
    const zBot = origCenterZ + frameH / 2;

    // 2. Fundo e moldura CAD da caixa expandida
    const planeGeo = new THREE.PlaneGeometry(frameW, frameH);
    planeGeo.rotateX(-Math.PI / 2);
    const planeMesh = new THREE.Mesh(planeGeo, MATS.cmosFrameFill);
    planeMesh.position.set(origCenterX, 0.04, origCenterZ);
    planeMesh.renderOrder = 2;
    planeMesh.userData = { kind: 'subcircuit', comp, subCirc, stats };
    state.clickableGates.push(planeMesh);
    group.add(planeMesh);

    const borderPts = [
        new THREE.Vector3(xLeft, 0.06, zTop),
        new THREE.Vector3(xRight, 0.06, zTop),
        new THREE.Vector3(xRight, 0.06, zBot),
        new THREE.Vector3(xLeft, 0.06, zBot),
        new THREE.Vector3(xLeft, 0.06, zTop)
    ];
    const borderLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(borderPts), MATS.cmosFrameBorder);
    borderLine.renderOrder = 2;
    group.add(borderLine);

    const headerLbl = createTextSprite(`${comp.name} (${stats.totalGates}P · ${stats.totalTransistors}T)`, theme.textPrimary, 20, 0.62);
    headerLbl.position.set(origCenterX, 0.45, zTop - 0.42);
    headerLbl.renderOrder = 4;
    group.add(headerLbl);

    // 3. Grupo interior escalado com portas lógicas e fios do sub-circuito
    const innerGroup = new THREE.Group();
    innerGroup.scale.set(innerScale, innerScale, innerScale);
    innerGroup.position.set(
        origCenterX - innerCx * innerScale,
        0.06,
        origCenterZ - innerCz * innerScale
    );
    group.add(innerGroup);

    const subPrefix = `root/${comp.id}`;

    // Helper para ler valor elétrico real de um ponto dentro do sub-circuito no simulador
    const getInnerVal = (pt) => {
        if (!state.simulator || !state.isInteractive) return 0;
        const net = state.simulator.find(state.simulator.key(subPrefix, pt));
        return state.simulator.getNetValue(net);
    };

    // Fios interiores do sub-circuito
    (subCirc.wires || []).forEach((w) => {
        const val = getInnerVal(w.from);
        const p1 = { x: w.from.x * SCALE, z: w.from.y * SCALE };
        const p2 = { x: w.to.x * SCALE, z: w.to.y * SCALE };
        const seg = createWireSegment(p1, p2, getSignalRadius(val, 0.09), getSignalMat(val), 0.08, 3);
        if (seg) innerGroup.add(seg);
    });

    // Portas interiores do sub-circuito (em modo Simples: AND, OR, NOT, etc.)
    (subCirc.comps || []).forEach((c) => {
        if (c.name === 'Pin' || c.name === 'Clock' || c.name === 'Text') return;
        const info = getGateCMOSInfo(c.name, c.inputs);
        if (info.isGate) {
            const gObj = buildSimpleGate(c, `${subPrefix}/${c.id}`);
            gObj.position.set(c.loc.x * SCALE, 0.06, c.loc.y * SCALE);
            gObj.rotation.y = getFacingRotationY(c.facing);
            innerGroup.add(gObj);
        }
    });

    // 4. Ligar pinos internos às arestas esquerda (entradas) e direita (saídas) da moldura
    //    e registar o mapeamento (pino original -> novo terminal expandido) para o circuito pai
    const portMap = [];

    spec.inputs.forEach((p, idx) => {
        const innerPinX = origCenterX + (p.comp.loc.x * SCALE - innerCx) * innerScale;
        const innerPinZ = origCenterZ + (p.comp.loc.y * SCALE - innerCz) * innerScale;
        const val = getInnerVal(p.comp.loc);

        // Traço interno da aresta esquerda da moldura até ao ponto onde o pino interno começava
        addPolyline(group, [{ x: xLeft, z: innerPinZ }, { x: innerPinX, z: innerPinZ }], val, 0.048, 0.10, 3);
        addTerminalDot(group, xLeft, innerPinZ, val, 0.095);

        const lbl = createTextSprite(p.label || `I${idx}`, theme.textPrimary, 18, 0.48);
        lbl.position.set(xLeft - 0.42, 0.35, innerPinZ);
        lbl.renderOrder = 4;
        group.add(lbl);

        portMap.push({
            side: 'in',
            origLocal: { x: p.localX * SCALE, z: p.localY * SCALE },
            newLocal: { x: xLeft, z: innerPinZ }
        });
    });

    spec.outputs.forEach((p, idx) => {
        const innerPinX = origCenterX + (p.comp.loc.x * SCALE - innerCx) * innerScale;
        const innerPinZ = origCenterZ + (p.comp.loc.y * SCALE - innerCz) * innerScale;
        const val = getInnerVal(p.comp.loc);

        // Traço interno do pino de saída interior até à aresta direita da moldura
        addPolyline(group, [{ x: innerPinX, z: innerPinZ }, { x: xRight, z: innerPinZ }], val, 0.048, 0.10, 3);
        addTerminalDot(group, xRight, innerPinZ, val, 0.095);

        const lbl = createTextSprite(p.label || `O${idx}`, theme.textPrimary, 18, 0.48);
        lbl.position.set(xRight + 0.42, 0.35, innerPinZ);
        lbl.renderOrder = 4;
        group.add(lbl);

        portMap.push({
            side: 'out',
            origLocal: { x: p.localX * SCALE, z: p.localY * SCALE },
            newLocal: { x: xRight, z: innerPinZ }
        });
    });

    return {
        group,
        localBox: { minX: xLeft, maxX: xRight, minZ: zTop, maxZ: zBot },
        portMap
    };
}


/**
 * Bloco de aviso visual quando um circuito referencia uma biblioteca externa (.circ)
 * que ainda não foi carregada no navegador.
 */
export function buildMissingLibBlock(comp) {
    const group = new THREE.Group();
    const theme = getActiveTheme();
    const w = 4.6;
    const h = 3.2;

    const boxGeo = new THREE.BoxGeometry(w, 0.32, h);
    const boxMesh = new THREE.Mesh(boxGeo, MATS.subBlockFill);
    boxMesh.position.set(-w / 2, 0.16, 0);
    boxMesh.renderOrder = 2;
    boxMesh.userData = { kind: 'missingLib', comp };
    state.clickableGates.push(boxMesh);
    group.add(boxMesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), MATS.pinBorderHi);
    edges.position.copy(boxMesh.position);
    edges.renderOrder = 2;
    group.add(edges);

    const warnTitle = createTextSprite('Lib em falta', theme.textHigh, 20, 0.62);
    warnTitle.position.set(-w / 2, 0.55, -0.55);
    warnTitle.renderOrder = 4;
    group.add(warnTitle);

    const fileLbl = createTextSprite(comp.externalLibFile || comp.name, theme.textPrimary, 16, 0.48);
    fileLbl.position.set(-w / 2, 0.55, 0.45);
    fileLbl.renderOrder = 4;
    group.add(fileLbl);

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
    const isClock = comp.name === 'Clock';
    const isOut = comp.isOutput;
    const isInput = (comp.name === 'Pin' && !isOut);
    const val = overrideVal !== null ? overrideVal : (state.simulator ? state.simulator.getPointValue(comp.loc) : 0);
    const isHigh = state.isInteractive && val === 1;
    const theme = getActiveTheme();

    if (isClock) {
        const cfg = getClockConfig(comp.id);
        const running = isClockRunning(comp.id);
        const cx = -0.925;

        const boxGeo = new THREE.BoxGeometry(1.85, 0.34, 1.85);
        const box = new THREE.Mesh(boxGeo, MATS.pinBoxFill);
        box.position.set(cx, 0.17, 0);
        box.userData = { kind: 'clock', comp, isInput: true, val };
        state.clickableGates.push(box);
        group.add(box);

        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(boxGeo),
            isHigh ? MATS.pinBorderHi : MATS.pinBorder
        );
        edges.position.copy(box.position);
        group.add(edges);

        // Símbolo de onda quadrada do Logisim (▁┌┐▁) na metade superior do bloco
        const yWave = 0.37;
        const wavePts = [
            new THREE.Vector3(cx - 0.52, yWave, -0.02),
            new THREE.Vector3(cx - 0.22, yWave, -0.02),
            new THREE.Vector3(cx - 0.22, yWave, -0.56),
            new THREE.Vector3(cx + 0.22, yWave, -0.56),
            new THREE.Vector3(cx + 0.22, yWave, -0.02),
            new THREE.Vector3(cx + 0.52, yWave, -0.02)
        ];
        const waveMat = isHigh ? MATS.pinBorderHi : MATS.gateOutline;
        const waveLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wavePts), waveMat);
        waveLine.renderOrder = 4;
        group.add(waveLine);

        // 1) Botão clicável Play / Pause (▶ / ⏸) na metade inferior do bloco
        const playBtnZ = 0.46;
        const playIcon = running ? '⏸' : '▶';
        const playColor = running ? theme.textHigh : theme.textPrimary;
        const playSprite = createTextSprite(playIcon, playColor, 26, 0.62);
        playSprite.position.set(cx, 0.54, playBtnZ);
        playSprite.renderOrder = 5;
        group.add(playSprite);

        const playHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.72), MATS.hitBoxInvisible);
        playHit.position.set(cx, 0.35, playBtnZ);
        playHit.userData = { kind: 'clockPlayBtn', comp };
        state.clickableClockControls.push(playHit);
        group.add(playHit);

        // 2) Mini slider de velocidade logo abaixo do Clock (0.25 Hz -> 5 Hz)
        const sliderZ = 1.32;
        const sliderW = 1.75;
        const minX = cx - sliderW / 2;
        const maxX = cx + sliderW / 2;
        const minHz = 0.25;
        const maxHz = 5.0;
        const t = Math.min(1, Math.max(0, (cfg.freqHz - minHz) / (maxHz - minHz)));
        const knobX = minX + t * sliderW;

        // Calha de fundo do slider
        const trackMesh = new THREE.Mesh(new THREE.BoxGeometry(sliderW, 0.04, 0.12), MATS.mosChannelOff);
        trackMesh.position.set(cx, 0.08, sliderZ);
        trackMesh.renderOrder = 3;
        group.add(trackMesh);

        // Preenchimento ativo do slider
        const fillW = Math.max(0.06, knobX - minX);
        const fillMesh = new THREE.Mesh(
            new THREE.BoxGeometry(fillW, 0.05, 0.12),
            running ? MATS.wireHigh : MATS.wireNeutral
        );
        fillMesh.position.set(minX + fillW / 2, 0.09, sliderZ);
        fillMesh.renderOrder = 4;
        group.add(fillMesh);

        // Botão (knob) do slider
        const knobGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16);
        const knobMesh = new THREE.Mesh(knobGeo, running ? MATS.wireHigh : MATS.pinBoxFill);
        knobMesh.position.set(knobX, 0.14, sliderZ);
        knobMesh.renderOrder = 5;
        group.add(knobMesh);

        const knobOutline = new THREE.LineSegments(
            new THREE.EdgesGeometry(knobGeo, 35),
            running ? MATS.pinBorderHi : MATS.pinBorder
        );
        knobOutline.position.copy(knobMesh.position);
        knobOutline.renderOrder = 5;
        group.add(knobOutline);

        // Hitbox interativa do slider (suporta clique e arrasto)
        const sliderHit = new THREE.Mesh(new THREE.BoxGeometry(sliderW + 0.35, 0.45, 0.52), MATS.hitBoxInvisible);
        sliderHit.position.set(cx, 0.22, sliderZ);
        sliderHit.userData = {
            kind: 'clockSlider',
            comp,
            minX,
            maxX,
            minHz,
            maxHz,
            parentGroup: group
        };
        state.clickableClockControls.push(sliderHit);
        group.add(sliderHit);

        // Texto da velocidade por baixo do slider (ex: "1 Hz", "2.5 Hz")
        const freqText = `${Number(cfg.freqHz.toFixed(2))} Hz`;
        const freqSprite = createTextSprite(freqText, theme.textSecondary, 18, 0.50);
        freqSprite.position.set(cx, 0.45, sliderZ + 0.46);
        freqSprite.renderOrder = 5;
        group.add(freqSprite);

        // Etiqueta superior do Clock
        const lblText = comp.label || 'CLK';
        const lbl = createTextSprite(lblText, theme.textPrimary, 26, 0.90);
        lbl.position.set(cx, 0.55, -1.50);
        group.add(lbl);

        return group;
    }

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
    const valColor = !state.isInteractive
        ? theme.textPrimary
        : (val === 'Z'
            ? (state.isDarkRender ? '#22d3ee' : '#1d4ed8')
            : (val === 'E' ? '#f59e0b' : (isHigh ? theme.textHigh : theme.textPrimary)));
    const valSprite = createTextSprite(valStr, valColor, 40, 1.05);
    valSprite.position.set(-0.95, 0.55, 0);
    group.add(valSprite);

    if (comp.label) {
        const lbl = createTextSprite(comp.label, theme.textPrimary, 30, 1.05);
        lbl.position.set(-0.95, 0.55, -1.55);
        group.add(lbl);
    }

    return group;
}