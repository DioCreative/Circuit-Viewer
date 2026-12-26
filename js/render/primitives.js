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
    const v1 = new THREE.Vector3(p1.x, yHeight, p1.z);
    const v2 = new THREE.Vector3(p2.x, yHeight, p2.z);
    const dist = v1.distanceTo(v2);
    if (dist < 0.001) return null;

    const geo = new THREE.CylinderGeometry(radius, radius, dist, 8);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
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
