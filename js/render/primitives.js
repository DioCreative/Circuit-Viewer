import * as THREE from 'three';
import { MATS, getSignalMat, getSignalRadius } from './materials.js';

export function createTextSprite(text, color = '#111827', fontSize = 36, scale = 1.15) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    const metrics = ctx.measureText(text);
    const pad = 10;
    canvas.width = Math.max(40, Math.ceil(metrics.width + pad * 2));
    canvas.height = Math.ceil(fontSize + pad * 1.4);

    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(scale * (canvas.width / canvas.height), scale, 1);
    return sprite;
}
export function createWireSegment(p1, p2, radius = 0.085, material = MATS.wireNeutral, yHeight = 0.01, renderOrder = 1) {
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return null;

    // Traço plano (baixa altura em Y) para não engrossar quando visto de lado em perspetiva
    const wireH = 0.024;
    const geo = new THREE.BoxGeometry(dist + radius * 1.4, wireH, radius * 2);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set((p1.x + p2.x) / 2, yHeight, (p1.z + p2.z) / 2);
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.renderOrder = renderOrder;
    return mesh;
}

export function addPolyline(group, pts, val, baseR = 0.045, yHeight = 0.10, renderOrder = 3) {
    const mat = getSignalMat(val);
    const r = getSignalRadius(val, baseR);
    for (let i = 0; i < pts.length - 1; i++) {
        const seg = createWireSegment(pts[i], pts[i + 1], r, mat, yHeight, renderOrder);
        if (seg) group.add(seg);
    }
}

export function extrudeShapeXZ(shape, depth = 0.35) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, depth, 0);
    return geo;
}