import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { state } from '../state.js';
import { drawTimingDiagram } from '../ui/timingDiagram.js';
import { onCanvasClick, onCanvasHover } from './renderer.js';

export function initThree() {
    state.container = document.getElementById('canvas-container');
    state.scene = new THREE.Scene();
    state.scene.background = new THREE.Color(0xf8f9fa);

    state.camera = new THREE.PerspectiveCamera(40, state.container.clientWidth / state.container.clientHeight, 0.1, 1000);
    state.camera.position.set(35, 65, 0.1);

    state.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    state.renderer.setSize(state.container.clientWidth, state.container.clientHeight);
    state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    state.container.appendChild(state.renderer.domElement);

    state.controls = new OrbitControls(state.camera, state.renderer.domElement);
    state.controls.enableDamping = true;
    state.controls.dampingFactor = 0.08;
    state.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    state.controls.minDistance = 5;
    state.controls.maxDistance = 300;
    state.controls.zoomSpeed = 1.15;

    state.scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.35);
    dirLight.position.set(30, 80, 20);
    state.scene.add(dirLight);

    state.gridHelper = new THREE.GridHelper(240, 120, 0xd1d5db, 0xe5e7eb);
    state.gridHelper.position.y = -0.05;
    state.scene.add(state.gridHelper);

    state.darkGridHelper = new THREE.GridHelper(240, 120, 0x374151, 0x1f2937);
    state.darkGridHelper.position.y = -0.05;
    state.darkGridHelper.visible = false;
    state.scene.add(state.darkGridHelper);

    window.addEventListener('resize', onWindowResize);
    state.renderer.domElement.addEventListener('pointerdown', (e) => {
        state.pointerDownPos = { x: e.clientX, y: e.clientY };
    });
    state.renderer.domElement.addEventListener('pointerup', onCanvasClick);
    state.renderer.domElement.addEventListener('pointermove', onCanvasHover);
}

export function onWindowResize() {
    state.camera.aspect = state.container.clientWidth / state.container.clientHeight;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(state.container.clientWidth, state.container.clientHeight);
    drawTimingDiagram();
}

export function animate() {
    requestAnimationFrame(animate);
    state.controls.update();
    state.renderer.render(state.scene, state.camera);
}

export function getCircuitBounds() {
    if (!state.circuitGroup) return { center: new THREE.Vector3(35, 0, 22), size: new THREE.Vector3(45, 2, 30) };
    const box = new THREE.Box3().setFromObject(state.circuitGroup);
    if (box.isEmpty()) return { center: new THREE.Vector3(35, 0, 22), size: new THREE.Vector3(45, 2, 30) };
    const center = new THREE.Vector3(), size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    return { center, size };
}

export function fitCameraToCircuit(isTopDown = true) {
    const { center, size } = getCircuitBounds();
    const maxDim = Math.max(size.x, size.z, 20);
    const dist = maxDim * 1.15;
    state.controls.target.copy(center);

    if (isTopDown) {
        // Modo 2D (estilo Logisim / KiCad): bloqueia rotação e faz Pan direto com botão esquerdo
        state.controls.enableRotate = false;
        state.controls.screenSpacePanning = true;
        state.controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
        state.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
        state.camera.position.set(center.x, dist * 1.15, center.z + 0.01);
    } else {
        // Modo 3D: reativa rotação com botão esquerdo e Pan com botão direito
        state.controls.enableRotate = true;
        state.controls.screenSpacePanning = false;
        state.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
        state.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
        state.camera.position.set(center.x, dist * 0.85, center.z + dist * 0.72);
    }
    state.controls.update();
}