import * as THREE from 'three';
import { state } from '../state.js';
import { getActiveTheme } from '../theme.js';
import { createTextSprite } from '../render/primitives.js';

/**
 * Normaliza o nome da porta lógica para obter a expressão booleana e a explicação CMOS.
 */
function normalizeGateType(name = '') {
    const n = String(name).toUpperCase().replace(/\s+GATE$/i, '').trim();
    if (n === 'NOT' || n === 'INVERTER') return 'NOT';
    if (n === 'BUFFER') return 'BUFFER';
    if (n === 'NAND') return 'NAND';
    if (n === 'AND') return 'AND';
    if (n === 'NOR') return 'NOR';
    if (n === 'OR') return 'OR';
    if (n === 'XOR') return 'XOR';
    if (n === 'XNOR') return 'XNOR';
    return n;
}

function getGateInputValues(comp) {
    if (!comp || !state.simulator) return [];
    // Tenta ler as entradas reais do simulador se disponíveis; caso contrário usa metadados do item
    if (typeof state.simulator.getGateState === 'function') {
        const gs = state.simulator.getGateState(comp.id);
        if (gs && Array.isArray(gs.inputs)) return gs.inputs;
    }
    if (Array.isArray(comp._lastInputs)) return comp._lastInputs;
    const count = Math.max(1, parseInt(comp.inputs, 10) || (normalizeGateType(comp.name) === 'NOT' ? 1 : 2));
    return new Array(count).fill(null);
}

function getGateOutputValue(comp, fallbackVal = null) {
    if (fallbackVal !== null && fallbackVal !== undefined) return fallbackVal;
    if (comp && state.simulator && comp.loc) {
        return state.simulator.getPointValue(comp.loc);
    }
    return 0;
}

function getGateBooleanInfo(gateType, inCount, inVals, outVal, isInteractive) {
    const vars = Array.from({ length: inCount }, (_, i) => String.fromCharCode(65 + i));
    const valsKnown = isInteractive && inVals.length === inCount && inVals.every(v => v === 0 || v === 1);

    const fmtVal = (v) => `<span class="font-bold ${v ? 'text-red-500' : 'text-gray-400'}">${v}</span>`;
    const joinVars = (sep) => vars.join(sep);
    const joinVals = (sep) => inVals.map(fmtVal).join(sep);

    let formulaHTML = `Y = f(${vars.join(', ')})`;
    let evalHTML = '';
    let pullUpDesc = '';
    let pullDownDesc = '';

    switch (gateType) {
        case 'NOT':
            formulaHTML = `Y = <span class="inline-block border-t border-current leading-none pt-[1px]">A</span>`;
            if (valsKnown) evalHTML = `¬(${fmtVal(inVals[0])}) = ${fmtVal(outVal)}`;
            pullUpDesc = 'Entrada A = 0 liga o PMOS superior, fechando o caminho direto de VDD (+3.3V) até à saída Y.';
            pullDownDesc = 'Entrada A = 1 liga o NMOS inferior, fechando o caminho da saída Y até à massa GND (0V).';
            break;
        case 'BUFFER':
            formulaHTML = `Y = A`;
            if (valsKnown) evalHTML = `${fmtVal(inVals[0])} = ${fmtVal(outVal)}`;
            pullUpDesc = 'Dois inversores em cascata: o 2.º estágio fecha o PMOS de VDD (+3.3V) até Y.';
            pullDownDesc = 'Dois inversores em cascata: o 2.º estágio fecha o NMOS de Y até GND (0V).';
            break;
        case 'NAND':
            formulaHTML = `Y = <span class="inline-block border-t border-current leading-none pt-[1px]">${joinVars(' · ')}</span>`;
            if (valsKnown) evalHTML = `¬(${joinVals(' · ')}) = ${fmtVal(outVal)}`;
            pullUpDesc = 'Pelo menos uma entrada está a 0: um ou mais PMOS em paralelo conduzem, ligando VDD (+3.3V) à saída Y.';
            pullDownDesc = 'Todas as entradas estão a 1: todos os NMOS em série conduzem em simultâneo, drenando a saída Y para GND (0V).';
            break;
        case 'AND':
            formulaHTML = `Y = ${joinVars(' · ')}`;
            if (valsKnown) evalHTML = `${joinVals(' · ')} = ${fmtVal(outVal)}`;
            pullUpDesc = 'Estágio NAND desce a 0 (NMOS em série ON) e o Inversor final fecha o PMOS, ligando VDD (+3.3V) até Y.';
            pullDownDesc = 'Estágio NAND fica a 1 (PMOS em paralelo ON) e o Inversor final fecha o NMOS, ligando Y até GND (0V).';
            break;
        case 'NOR':
            formulaHTML = `Y = <span class="inline-block border-t border-current leading-none pt-[1px]">${joinVars(' + ')}</span>`;
            if (valsKnown) evalHTML = `¬(${joinVals(' + ')}) = ${fmtVal(outVal)}`;
            pullUpDesc = 'Todas as entradas estão a 0: todos os PMOS em série conduzem, ligando VDD (+3.3V) até à saída Y.';
            pullDownDesc = 'Pelo menos uma entrada está a 1: um ou mais NMOS em paralelo conduzem, drenando Y para GND (0V).';
            break;
        case 'OR':
            formulaHTML = `Y = ${joinVars(' + ')}`;
            if (valsKnown) evalHTML = `${joinVals(' + ')} = ${fmtVal(outVal)}`;
            pullUpDesc = 'Estágio NOR desce a 0 (NMOS em paralelo ON) e o Inversor final fecha o PMOS, ligando VDD (+3.3V) até Y.';
            pullDownDesc = 'Estágio NOR fica a 1 (PMOS em série ON) e o Inversor final fecha o NMOS, ligando Y até GND (0V).';
            break;
        case 'XOR':
            formulaHTML = `Y = ${joinVars(' ⊕ ')}`;
            if (valsKnown) evalHTML = `${joinVals(' ⊕ ')} = ${fmtVal(outVal)}`;
            pullUpDesc = 'Entradas com paridade ímpar de 1s: a rede Pull-Up (PMOS) fecha o caminho de VDD (+3.3V) até Y.';
            pullDownDesc = 'Entradas com paridade par de 1s: a rede Pull-Down (NMOS) fecha o caminho de Y até GND (0V).';
            break;
        case 'XNOR':
            formulaHTML = `Y = <span class="inline-block border-t border-current leading-none pt-[1px]">${joinVars(' ⊕ ')}</span>`;
            if (valsKnown) evalHTML = `¬(${joinVals(' ⊕ ')}) = ${fmtVal(outVal)}`;
            pullUpDesc = 'Entradas com paridade par: a rede Pull-Up (PMOS) fecha o caminho de VDD (+3.3V) até Y.';
            pullDownDesc = 'Entradas com paridade ímpar: a rede Pull-Down (NMOS) fecha o caminho de Y até GND (0V).';
            break;
        default:
            pullUpDesc = 'Rede Pull-Up (PMOS) ativa: caminho fechado de VDD (+3.3V) até à saída.';
            pullDownDesc = 'Rede Pull-Down (NMOS) ativa: caminho fechado da saída até GND (0V).';
    }

    return { formulaHTML, evalHTML, pullUpDesc, pullDownDesc };
}

/**
 * Remove o destaque visual 3D do caminho elétrico fechado.
 */
export function clearLivePathHighlight() {
    if (state.livePathHighlight && state.scene) {
        state.scene.remove(state.livePathHighlight);
        state.livePathHighlight = null;
    }
}

/**
 * Cria um sprite com formato de "pill" (fundo opaco subtil + borda + texto nítido)
 * para garantir leitura limpa sobre fios e componentes, tanto no modo claro como escuro.
 */
function createPillBadgeSprite(text, accentColor, isDark) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const fontSize = 26;
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    const metrics = ctx.measureText(text);
    const padX = 18;
    const padY = 10;
    const w = Math.ceil(metrics.width + padX * 2);
    const h = fontSize + padY * 2;
    canvas.width = w;
    canvas.height = h;

    const r = h / 2;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.quadraticCurveTo(w, 0, w, r);
    ctx.lineTo(w, h - r);
    ctx.quadraticCurveTo(w, h, w - r, h);
    ctx.lineTo(r, h);
    ctx.quadraticCurveTo(0, h, 0, h - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();

    ctx.fillStyle = isDark ? 'rgba(20, 20, 20, 0.94)' : 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    const worldH = 0.42;
    sprite.scale.set(worldH * (w / h), worldH, 1);
    return sprite;
}

/**
 * Destaca visualmente no canvas o caminho elétrico fechado (VDD -> Saída ou Saída -> GND)
 * de forma limpa e lateral, sem tapar o símbolo do transístor ou da porta lógica.
 */
export function highlightElectricalPath(hitObject, item) {
    clearLivePathHighlight();
    if (!hitObject || !item || !state.scene || !state.isInteractive) return;

    const kind = item.kind;
    if (kind !== 'gate' && kind !== 'transistor') return;

    const box = new THREE.Box3().setFromObject(hitObject);
    if (box.isEmpty()) return;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    let mode = null; // 'vdd' | 'gnd' | 'off'
    if (kind === 'gate') {
        const outVal = getGateOutputValue(item.comp, item.val);
        mode = outVal === 1 ? 'vdd' : 'gnd';
    } else if (kind === 'transistor') {
        const isPMOS = String(item.type || item.mosType || '').toUpperCase().includes('P');
        const gateVal = item.gateVal ?? item.val ?? 0;
        const isOn = isPMOS ? gateVal === 0 : gateVal === 1;
        if (!isOn) {
            mode = 'off';
        } else {
            mode = isPMOS ? 'vdd' : 'gnd';
        }
    }

    if (!mode || mode === 'off') return;

    const group = new THREE.Group();
    const y = Math.max(0.35, box.max.y + 0.08);
    const isVdd = mode === 'vdd';
    const colorHex = isVdd ? 0xef4444 : 0x0ea5e9;
    const colorCss = isVdd ? '#ef4444' : (state.isDarkRender ? '#38bdf8' : '#0284c7');
    const tubeMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });

    if (kind === 'transistor') {
        // Seta vertical fina e elegante ao lado direito do transístor (não tapa o canal nem a Gate)
        const arrowX = box.max.x + 0.22;
        const zStart = box.min.z + 0.05;
        const zEnd = box.max.z - 0.12;
        const pts = [
            new THREE.Vector3(arrowX, y, zStart),
            new THREE.Vector3(arrowX, y, zEnd)
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.038, 8, false), tubeMat);
        tube.renderOrder = 8;
        group.add(tube);

        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 12), tubeMat);
        cone.position.set(arrowX, y, box.max.z - 0.04);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
        cone.renderOrder = 9;
        group.add(cone);

        // Etiqueta compacta em formato "pill" posicionada à direita da seta
        const badgeText = isVdd ? 'VDD → Y' : 'Y → GND';
        const badgeSprite = createPillBadgeSprite(badgeText, colorCss, state.isDarkRender);
        badgeSprite.position.set(arrowX + 0.78, y + 0.15, center.z);
        badgeSprite.renderOrder = 10;
        group.add(badgeSprite);
    } else {
        // Para portas lógicas: contorno discreto pelo canto superior-direito (VDD) ou inferior-direito (GND)
        const edgeX = box.max.x + 0.18;
        const topZ = box.min.z - 0.18;
        const botZ = box.max.z + 0.18;

        const pts = isVdd
            ? [
                new THREE.Vector3(center.x, y, topZ),
                new THREE.Vector3(edgeX, y, topZ),
                new THREE.Vector3(edgeX, y, center.z - 0.08)
            ]
            : [
                new THREE.Vector3(edgeX, y, center.z + 0.08),
                new THREE.Vector3(edgeX, y, botZ),
                new THREE.Vector3(center.x, y, botZ)
            ];

        const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.08);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.045, 8, false), tubeMat);
        tube.renderOrder = 8;
        group.add(tube);

        const endPt = pts[pts.length - 1];
        const prevPt = pts[pts.length - 2];
        const dir = new THREE.Vector3().subVectors(endPt, prevPt).normalize();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), tubeMat);
        cone.position.copy(endPt);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        cone.renderOrder = 9;
        group.add(cone);

        const badgeText = isVdd ? 'VDD → Y' : 'Y → GND';
        const badgeSprite = createPillBadgeSprite(badgeText, colorCss, state.isDarkRender);
        badgeSprite.position.set(center.x, y + 0.2, isVdd ? (topZ - 0.34) : (botZ + 0.34));
        badgeSprite.renderOrder = 10;
        group.add(badgeSprite);
    }

    state.livePathHighlight = group;
    state.scene.add(group);
}

/**
 * Preenche o cartão #insp-live-theory no painel Inspetor & Física com:
 * - Expressão Booleana da porta + valores substituídos em tempo real
 * - Caminho elétrico fechado (VDD -> Saída ou Saída -> GND)
 * - Estado de condução do transístor PMOS / NMOS
 */
export function renderLiveTheoryFor(item) {
    const box = document.getElementById('insp-live-theory');
    if (!box) return;

    if (!item || (item.kind !== 'gate' && item.kind !== 'transistor')) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const theme = getActiveTheme();
    const isInteractive = state.isInteractive;

    if (item.kind === 'gate' && item.comp) {
        const gateType = normalizeGateType(item.comp.name);
        const inCount = Math.max(1, parseInt(item.comp.inputs, 10) || (gateType === 'NOT' ? 1 : 2));
        const inVals = getGateInputValues(item.comp);
        const outVal = getGateOutputValue(item.comp, item.val);
        const info = getGateBooleanInfo(gateType, inCount, inVals, outVal, isInteractive);

        const isPullUp = outVal === 1;
        const railBadge = !isInteractive
            ? `<span class="font-mono-code text-[10px] px-1.5 py-0.5 rounded border border-gray-300 text-gray-500">Ative o Modo Interativo</span>`
            : (isPullUp
                ? `<span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-500">VDD (+3.3V) ──▶ Saída (1)</span>`
                : `<span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-500">Saída (0) ──▶ GND (0V)</span>`
            );

        const pathText = !isInteractive
            ? 'Ligue o Modo Interativo (tecla I) para ver em tempo real se o caminho elétrico fechado liga a saída a VDD (+3.3V) ou a GND (0V).'
            : (isPullUp ? info.pullUpDesc : info.pullDownDesc);

        box.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Teoria em Tempo Real</span>
                ${railBadge}
            </div>
            <div class="border border-gray-200 rounded px-2.5 py-2 bg-white space-y-1">
                <div class="text-[10px] text-gray-500 uppercase tracking-wide">Expressão Booleana</div>
                <div class="font-mono-code text-xs font-semibold text-gray-900">${info.formulaHTML}</div>
                ${info.evalHTML ? `<div class="font-mono-code text-[11px] text-gray-600 pt-0.5 border-t border-gray-200">Em direto: ${info.evalHTML}</div>` : ''}
            </div>
            <div class="text-[11px] text-gray-700 leading-relaxed">
                <strong class="text-gray-900">Caminho Elétrico:</strong> ${pathText}
            </div>
        `;
        box.classList.remove('hidden');
        return;
    }

    if (item.kind === 'transistor') {
        const isPMOS = String(item.type || item.mosType || '').toUpperCase().includes('P');
        const gateVal = item.gateVal ?? item.val ?? 0;
        const isOn = isPMOS ? gateVal === 0 : gateVal === 1;

        const statusBadge = !isInteractive
            ? `<span class="font-mono-code text-[10px] px-1.5 py-0.5 rounded border border-gray-300 text-gray-500">Modo Estático</span>`
            : (isOn
                ? (isPMOS
                    ? `<span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-500">CONDUÇÃO (VDD → Y)</span>`
                    : `<span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-500">CONDUÇÃO (Y → GND)</span>`)
                : `<span class="font-mono-code text-[10px] font-semibold px-1.5 py-0.5 rounded border border-gray-300 text-gray-500">CORTE (Circuito Aberto)</span>`
            );

        const detailText = !isInteractive
            ? (isPMOS
                ? 'Este PMOS pertence à rede Pull-Up (ligada a VDD). Conduz quando a Gate recebe 0 (0V).'
                : 'Este NMOS pertence à rede Pull-Down (ligada a GND). Conduz quando a Gate recebe 1 (+3.3V).')
            : (isOn
                ? (isPMOS
                    ? 'A Gate está a 0V (LOW): formou-se um canal P condutor que fecha o caminho a partir de VDD (+3.3V).'
                    : 'A Gate está a +3.3V (HIGH): formou-se um canal N condutor que fecha o caminho para GND (0V).')
                : (isPMOS
                    ? 'A Gate está a +3.3V (HIGH): o canal P está bloqueado (corte), impedindo corrente vinda de VDD.'
                    : 'A Gate está a 0V (LOW): o canal N está bloqueado (corte), isolando a saída da massa GND.')
            );

        box.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Caminho Elétrico CMOS</span>
                ${statusBadge}
            </div>
            <div class="font-mono-code text-[11px] bg-white border border-gray-200 rounded px-2.5 py-1.5 text-gray-800">
                ${isPMOS ? 'Rede Pull-Up (PMOS)' : 'Rede Pull-Down (NMOS)'} · Gate = <strong>${isInteractive ? (gateVal ? '1 (+3.3V)' : '0 (0V)') : '—'}</strong>
            </div>
            <p class="text-[11px] text-gray-700 leading-relaxed">${detailText}</p>
        `;
        box.classList.remove('hidden');
    }
}

/**
 * Atualiza o cartão de teoria em tempo real quando as entradas mudam durante a simulação.
 */
export function refreshLiveTheory() {
    if (state.selectedItem) {
        renderLiveTheoryFor(state.selectedItem);
    }
}