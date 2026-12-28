import * as THREE from 'three';
import { state, SCALE } from '../state.js';
import { isSubcircuitComp, isMissingExternalSubcircuit, getGateCMOSInfo, getGateTotalWidth, getGateInputOffsets, getFacingRotationY } from '../core/gateMetadata.js';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';
import { createWireSegment } from './primitives.js';
import { buildSimpleGate } from './simpleView.js';
import { buildDetailedCMOSGate, getDetailedGateBoxHeight } from './cmosView.js';
import { buildSubcircuitBlock, buildExpandedSubcircuitBlock, buildMissingLibBlock, buildPinOrAux } from './blocks.js';
import { renderCompleteView } from './completeLayout.js';
import { fitCameraToCircuit } from './scene.js';
import { computeStats, updateStatsUI } from '../ui/stats.js';
import { showInspectorFor } from '../ui/inspector.js';
import { renderLiveTheoryFor, highlightElectricalPath, clearLivePathHighlight, refreshLiveTheory } from '../ui/liveTheory.js';
import { recordTimingSample } from '../ui/timingDiagram.js';
import { renderTruthTable } from '../ui/truthTable.js';
import { startSlowMoPropagation } from '../ui/slowMo.js';
import { toggleClockRun, setClockFreq } from '../ui/clockManager.js';
import { toggleInteractiveMode } from '../ui/controls.js';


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
    clearLivePathHighlight();

    state.circuitGroup = new THREE.Group();
    state.clickableInputs = [];
    state.clickableTransistors = [];
    state.clickableGates = [];
    state.clickableWires = [];
    state.clickableClockControls = [];

    const stats = computeStats(circuit);
    const subBadge = document.getElementById('subcircuit-badge');
    if (stats.subcircuitCount > 0) subBadge.classList.remove('hidden');
    else subBadge.classList.add('hidden');

    if (state.currentViewMode === 'complete') {
        renderCompleteView(circuit, () => {
            if (autoFit) fitCameraToCircuit(true);
        });
    } else {
        // 1. Pré-calcular caixas CMOS e sub-circuitos expandidos na Vista Detalhada
        const detailedBoxes = [];
        const expandedSubMap = new Map();
        const portRedirects = []; // { origX, origZ, newX, newZ, side }

        const toWorldFromComp = (comp, localPt) => {
            const rot = getFacingRotationY(comp.facing);
            const cos = Math.cos(rot), sin = Math.sin(rot);
            return {
                x: comp.loc.x * SCALE + localPt.x * cos + localPt.z * sin,
                z: comp.loc.y * SCALE - localPt.x * sin + localPt.z * cos
            };
        };

        if (state.currentViewMode === 'detailed') {
            const subComps = circuit.comps.filter(c => isSubcircuitComp(c));
            const MIN_SUB_GAP = 1.45; // Margem mínima visível entre molduras de sub-circuitos

            circuit.comps.forEach((comp) => {
                if (isSubcircuitComp(comp)) {
                    let minVertDist = Infinity;
                    for (const other of subComps) {
                        if (other.id === comp.id) continue;
                        const dx = Math.abs(other.loc.x - comp.loc.x) * SCALE;
                        const dz = Math.abs(other.loc.y - comp.loc.y) * SCALE;
                        if (dx < 16 && dz > 0.1 && dz < minVertDist) {
                            minVertDist = dz;
                        }
                    }
                    const maxFrameH = isFinite(minVertDist) ? Math.max(2.6, minVertDist - MIN_SUB_GAP) : null;
                    const expanded = buildExpandedSubcircuitBlock(comp, maxFrameH);
                    expandedSubMap.set(comp.id, expanded);
                    if (expanded.localBox) {
                        const c1 = toWorldFromComp(comp, { x: expanded.localBox.minX, z: expanded.localBox.minZ });
                        const c2 = toWorldFromComp(comp, { x: expanded.localBox.maxX, z: expanded.localBox.maxZ });
                        detailedBoxes.push({
                            minX: Math.min(c1.x, c2.x),
                            maxX: Math.max(c1.x, c2.x),
                            minZ: Math.min(c1.z, c2.z),
                            maxZ: Math.max(c1.z, c2.z)
                        });
                    }
                    (expanded.portMap || []).forEach((pm) => {
                        const origW = toWorldFromComp(comp, pm.origLocal);
                        const newW = toWorldFromComp(comp, pm.newLocal);
                        portRedirects.push({
                            origX: origW.x,
                            origZ: origW.z,
                            newX: newW.x,
                            newZ: newW.z,
                            side: pm.side
                        });
                    });
                } else if (getGateCMOSInfo(comp.name, comp.inputs).isGate) {
                    const offs = getGateInputOffsets(comp).map(o => o * SCALE);
                    detailedBoxes.push(getDetailedGateWorldBox(comp, offs));
                }
            });
        }

        const findRedirect = (pt) => {
            for (const r of portRedirects) {
                if (Math.hypot(pt.x - r.origX, pt.z - r.origZ) <= 0.25) return r;
            }
            return null;
        };

        // Deslocamento automático de pinos externos caso fiquem sobrepostos por um sub-circuito expandido
        const compShiftMap = new Map();
        if (state.currentViewMode === 'detailed' && expandedSubMap.size > 0) {
            circuit.comps.forEach((comp) => {
                if (comp.name !== 'Pin' && comp.name !== 'Clock') return;
                const wx = comp.loc.x * SCALE;
                const wz = comp.loc.y * SCALE;
                let shiftX = 0;
                detailedBoxes.forEach((b) => {
                    if (wz >= b.minZ - 2.0 && wz <= b.maxZ + 2.0) {
                        if (wx >= b.minX - 2.2 && wx <= (b.minX + b.maxX) / 2) {
                            shiftX = Math.min(shiftX, (b.minX - 3.6) - wx);
                        } else if (wx > (b.minX + b.maxX) / 2 && wx <= b.maxX + 2.2) {
                            shiftX = Math.max(shiftX, (b.maxX + 3.6) - wx);
                        }
                    }
                });
                if (Math.abs(shiftX) > 0.01) compShiftMap.set(comp.id, { dx: shiftX, dz: 0 });
            });
        }

        const getPointShift = (pt) => {
            for (const comp of circuit.comps) {
                const sh = compShiftMap.get(comp.id);
                if (!sh) continue;
                if (Math.hypot(pt.x - comp.loc.x * SCALE, pt.z - comp.loc.y * SCALE) <= 0.2) {
                    return sh;
                }
            }
            return { dx: 0, dz: 0 };
        };

        // 2. Render External Wires + Junctions on Layer 1 (y = 0.01, renderOrder = 1)
        const pointInfo = new Map();
        const addPt = (p, val) => {
            const k = `${p.x},${p.y}`;
            const curr = pointInfo.get(k) || { p, count: 0, val: 0 };
            curr.count++;
            curr.val = curr.val || val;
            pointInfo.set(k, curr);
        };

        // Se estivermos na Vista Detalhada com sub-circuitos expandidos, ligar os pinos/portas
        // externos diretamente aos novos terminais da moldura expandida (por rede elétrica),
        // evitando que os fios antigos fiquem desalinhados ou escondidos debaixo da moldura.
        const handledNets = new Set();
        if (state.currentViewMode === 'detailed' && expandedSubMap.size > 0 && state.simulator) {
            const subPortNets = new Map(); // net -> [{ x, z, side }]
            portRedirects.forEach((r) => {
                const origLogisimPt = { x: Math.round(r.origX / SCALE), y: Math.round(r.origZ / SCALE) };
                const net = state.simulator.find(state.simulator.key('root', origLogisimPt));
                if (!subPortNets.has(net)) subPortNets.set(net, []);
                subPortNets.get(net).push(r);
            });

            // Encontrar componentes externos ligados a essas redes
            const extPinNets = new Map(); // net -> [{ x, z, comp }]
            circuit.comps.forEach((comp) => {
                if (isSubcircuitComp(comp) || comp.name === 'Text') return;
                const sh = compShiftMap.get(comp.id) || { dx: 0, dz: 0 };
                const net = state.simulator.find(state.simulator.key('root', comp.loc));
                if (subPortNets.has(net)) {
                    if (!extPinNets.has(net)) extPinNets.set(net, []);
                    extPinNets.get(net).push({
                        x: comp.loc.x * SCALE + sh.dx,
                        z: comp.loc.y * SCALE + sh.dz,
                        comp
                    });
                }
            });

            subPortNets.forEach((ports, net) => {
                const extPts = extPinNets.get(net);
                if (!extPts || extPts.length === 0) return;
                handledNets.add(net);
                const val = state.simulator.getNetValue(net);

                extPts.forEach((ep) => {
                    ports.forEach((rp) => {
                        const pStart = { x: ep.x, z: ep.z };
                        const pEnd = { x: rp.newX, z: rp.newZ };
                        let pts;
                        if (Math.abs(pStart.z - pEnd.z) < 0.05) {
                            pts = [pStart, pEnd];
                        } else {
                            const midX = (pStart.x + pEnd.x) / 2;
                            pts = [pStart, { x: midX, z: pStart.z }, { x: midX, z: pEnd.z }, pEnd];
                        }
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
                                seg.userData = { kind: 'wire', wire: null, val };
                                state.clickableWires.push(seg);
                                state.circuitGroup.add(seg);
                            }
                        }
                    });
                });
            });
        }

        circuit.wires.forEach((w) => {
            const val = state.simulator ? state.simulator.getWireValue(w) : 0;
            if (handledNets.size > 0 && state.simulator) {
                const wNet = state.simulator.find(state.simulator.key('root', w.from));
                if (handledNets.has(wNet)) return;
            }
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
                const rawPt = { x: info.p.x * SCALE, z: info.p.y * SCALE };
                if (findRedirect(rawPt)) return;
                const jMesh = new THREE.Mesh(
                    new THREE.SphereGeometry(getSignalRadius(info.val, 0.19), 12, 12),
                    getSignalMat(info.val)
                );
                jMesh.position.set(rawPt.x, 0.02, rawPt.z);
                jMesh.renderOrder = 1;
                state.circuitGroup.add(jMesh);
            }
        });

        // 3. Render Components
        circuit.comps.forEach((comp) => {
            let compObj;
            if (isMissingExternalSubcircuit(comp)) {
                compObj = buildMissingLibBlock(comp);
            } else if (isSubcircuitComp(comp)) {
                compObj = state.currentViewMode === 'detailed' && expandedSubMap.has(comp.id)
                    ? expandedSubMap.get(comp.id).group
                    : buildSubcircuitBlock(comp);
            } else {
                const info = getGateCMOSInfo(comp.name, comp.inputs);
                if (info.isGate) {
                    if (state.currentViewMode === 'simple') {
                        compObj = buildSimpleGate(comp);
                    } else {
                        compObj = buildDetailedCMOSGate(comp);
                        const boxH = getDetailedGateBoxHeight(comp);
                        let minVertDist = Infinity;
                        for (const other of circuit.comps) {
                            if (other.id === comp.id) continue;
                            if (!getGateCMOSInfo(other.name, other.inputs).isGate) continue;
                            const dx = Math.abs(other.loc.x - comp.loc.x) * SCALE;
                            const dz = Math.abs(other.loc.y - comp.loc.y) * SCALE;
                            if (dx < 6.0 && dz > 0.1 && dz < minVertDist) {
                                minVertDist = dz;
                            }
                        }
                        const maxH = isFinite(minVertDist) ? Math.max(2.4, minVertDist - 0.85) : null;
                        if (maxH && boxH > maxH) {
                            const zScale = maxH / boxH;
                            compObj.scale.set(1, 1, zScale);
                        }
                    }
                } else {
                    compObj = buildPinOrAux(comp);
                }
            }
            const sh = compShiftMap.get(comp.id) || { dx: 0, dz: 0 };
            compObj.position.set(comp.loc.x * SCALE + sh.dx, 0, comp.loc.y * SCALE + sh.dz);
            compObj.rotation.y = getFacingRotationY(comp.facing);
            state.circuitGroup.add(compObj);
        });

        // Centrar o circuito em (0, 0) para coincidir com a Vista Completa
        const box = new THREE.Box3().setFromObject(state.circuitGroup);
        if (!box.isEmpty()) {
            const center = new THREE.Vector3();
            box.getCenter(center);
            state.circuitGroup.position.set(-center.x, 0, -center.z);
            state.circuitGroup.updateMatrixWorld(true);
        }
    }

    state.scene.add(state.circuitGroup);
    updateStatsUI(stats);
    refreshLiveTheory();

    if (autoFit && state.currentViewMode !== 'complete') fitCameraToCircuit(true);
}

export function updatePointer(e) {
    const rect = state.renderer.domElement.getBoundingClientRect();
    state.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    state.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}


const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _dragHit = new THREE.Vector3();

function applyClockSliderFromPointer(sliderObj, e) {
    if (!sliderObj || !sliderObj.userData) return;
    const { comp, minX, maxX, minHz, maxHz, parentGroup } = sliderObj.userData;
    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);
    if (!state.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;

    const localPt = parentGroup.worldToLocal(_dragHit.clone());
    const t = Math.min(1, Math.max(0, (localPt.x - minX) / Math.max(0.001, maxX - minX)));
    const rawHz = minHz + t * (maxHz - minHz);
    const snappedHz = Math.round(rawHz * 4) / 4; // passos de 0.25 Hz

    setClockFreq(comp.id, snappedHz);
    renderActiveCircuit(false);
}

export function onCanvasPointerDown(e) {
    state.pointerDownPos = { x: e.clientX, y: e.clientY };
    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);
    const clkHits = state.raycaster.intersectObjects(state.clickableClockControls, false);
    if (clkHits.length > 0 && clkHits[0].object.userData?.kind === 'clockSlider') {
        state.draggingClockSlider = clkHits[0].object;
        if (state.controls) state.controls.enabled = false;
        applyClockSliderFromPointer(state.draggingClockSlider, e);
    }
}

export function onCanvasHover(e) {
    if (state.draggingClockSlider) {
        state.renderer.domElement.style.cursor = 'ew-resize';
        applyClockSliderFromPointer(state.draggingClockSlider, e);
        return;
    }
    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);
    const clkCtrlHits = state.raycaster.intersectObjects(state.clickableClockControls, false);
    if (clkCtrlHits.length > 0) {
        const k = clkCtrlHits[0].object.userData?.kind;
        state.renderer.domElement.style.cursor = k === 'clockSlider' ? 'ew-resize' : 'pointer';
        return;
    }
    if (state.isInteractive && state.raycaster.intersectObjects(state.clickableInputs, false).length > 0) {
        state.renderer.domElement.style.cursor = 'pointer';
        return;
    }
    const gateHover = state.raycaster.intersectObjects(state.clickableGates, false);
    if (gateHover.length > 0 && gateHover[0].object.userData?.kind === 'clock') {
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
    if (state.draggingClockSlider) {
        state.draggingClockSlider = null;
        if (state.controls) state.controls.enabled = true;
        return;
    }
    if (Math.hypot(e.clientX - state.pointerDownPos.x, e.clientY - state.pointerDownPos.y) > 5) return;

    updatePointer(e);
    state.raycaster.setFromCamera(state.pointer, state.camera);

    // 0. Check direct Clock Play/Pause button or Slider click
    const clkHits = state.raycaster.intersectObjects(state.clickableClockControls, false);
    if (clkHits.length > 0) {
        const ud = clkHits[0].object.userData;
        if (ud.kind === 'clockPlayBtn' && ud.comp) {
            if (!state.isInteractive) toggleInteractiveMode();
            state.selectedItem = { kind: 'clock', comp: ud.comp };
            toggleClockRun(ud.comp.id);
            renderActiveCircuit(false);
            return;
        }
        if (ud.kind === 'clockSlider') {
            applyClockSliderFromPointer(clkHits[0].object, e);
            return;
        }
    }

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
    clearLivePathHighlight();

    // 2. Check Individual Transistor Click (in Detailed View or Complete CMOS View)
    if (state.currentViewMode === 'detailed' || (state.currentViewMode === 'complete' && state.completeSubMode === 'cmos')) {
        const tHits = state.raycaster.intersectObjects(state.clickableTransistors, false);
        if (tHits.length > 0) {
            const hit = tHits[0].object;
            state.selectedItem = hit.userData;
            showInspectorFor(hit.userData);
            renderLiveTheoryFor(hit.userData);
            highlightElectricalPath(hit, hit.userData);
            state.selectedHighlight = new THREE.Box3Helper(new THREE.Box3().setFromObject(hit), 0xdc2626);
            state.scene.add(state.selectedHighlight);
            return;
        }
    }

    // 3. Check Gate / Pin / Clock Click
    const gHits = state.raycaster.intersectObjects(state.clickableGates, false);
    if (gHits.length > 0) {
        const hit = gHits[0].object;
        state.selectedItem = hit.userData;
        showInspectorFor(hit.userData);
        renderLiveTheoryFor(hit.userData);
        highlightElectricalPath(hit, hit.userData);
        const hlColor = state.isDarkRender ? 0xf8fafc : 0x111827;
        state.selectedHighlight = new THREE.Box3Helper(new THREE.Box3().setFromObject(hit), hlColor);
        state.scene.add(state.selectedHighlight);
        return;
    }

    // 4. Check Wire Click
    const wHits = state.raycaster.intersectObjects(state.clickableWires, false);
    if (wHits.length > 0) {
        const hit = wHits[0].object;
        state.selectedItem = hit.userData;
        showInspectorFor(hit.userData);
        renderLiveTheoryFor(hit.userData);
        return;
    }

    state.selectedItem = null;
    renderLiveTheoryFor(null);
}