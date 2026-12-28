import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { state } from '../state.js';
import { drawTimingDiagram } from '../ui/timingDiagram.js';
import { onCanvasClick, onCanvasHover, onCanvasPointerDown } from './renderer.js';
import { THEMES } from '../theme.js';

const ORTHO_FRUSTUM = 50;
let perspCamera = null;
let orthoCamera = null;

function updateOrthoFrustum(cam, width, height) {
    const aspect = width / Math.max(1, height);
    cam.left   = (-ORTHO_FRUSTUM * aspect) / 2;
    cam.right  = ( ORTHO_FRUSTUM * aspect) / 2;
    cam.top    =  ORTHO_FRUSTUM / 2;
    cam.bottom = -ORTHO_FRUSTUM / 2;
    cam.updateProjectionMatrix();
}

export function initThree() {
    state.container = document.getElementById('canvas-container');
    state.scene = new THREE.Scene();
    state.scene.background = new THREE.Color(THEMES.light.bgHex);

    const w = state.container.clientWidth;
    const h = state.container.clientHeight;
    const aspect = w / Math.max(1, h);

    // Câmara 3D (Perspetiva)
    perspCamera = new THREE.PerspectiveCamera(40, aspect, 0.1, 1000);
    perspCamera.position.set(0, 65, 0.1);

    // Câmara 2D (Ortográfica pura de topo)
    orthoCamera = new THREE.OrthographicCamera(
        (-ORTHO_FRUSTUM * aspect) / 2,
        ( ORTHO_FRUSTUM * aspect) / 2,
        ORTHO_FRUSTUM / 2,
        -ORTHO_FRUSTUM / 2,
        0.1,
        1000
    );
    orthoCamera.position.set(0, 100, 0.001);

    // Arranca em modo 2D Ortográfico
    state.camera = orthoCamera;

    state.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
    });
    state.renderer.setSize(w, h);
    state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    state.container.appendChild(state.renderer.domElement);

    state.controls = new OrbitControls(state.camera, state.renderer.domElement);
    state.controls.enableDamping = true;
    state.controls.dampingFactor = 0.08;
    state.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    state.controls.minDistance = 5;
    state.controls.maxDistance = 300;
    state.controls.minZoom = 0.25;
    state.controls.maxZoom = 12;
    state.controls.zoomSpeed = 1.15;

    state.scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.35);
    dirLight.position.set(30, 80, 20);
    state.scene.add(dirLight);

    state.gridHelper = new THREE.GridHelper(240, 120, THEMES.light.gridMain, THEMES.light.gridSub);
    state.gridHelper.position.y = -0.05;
    state.scene.add(state.gridHelper);

    state.darkGridHelper = new THREE.GridHelper(240, 120, THEMES.dark.gridMain, THEMES.dark.gridSub);
    state.darkGridHelper.position.y = -0.05;
    state.darkGridHelper.visible = false;
    state.scene.add(state.darkGridHelper);

    window.addEventListener('resize', onWindowResize);
    state.renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    state.renderer.domElement.addEventListener('pointerup', onCanvasClick);
    state.renderer.domElement.addEventListener('pointermove', onCanvasHover);
}

export function onWindowResize() {
    const w = state.container.clientWidth;
    const h = state.container.clientHeight;
    perspCamera.aspect = w / Math.max(1, h);
    perspCamera.updateProjectionMatrix();
    updateOrthoFrustum(orthoCamera, w, h);
    state.renderer.setSize(w, h);
    drawTimingDiagram();
}

export function animate() {
    requestAnimationFrame(animate);
    state.controls.update();
    state.renderer.render(state.scene, state.camera);
}

export function getCircuitBounds() {
    if (!state.circuitGroup) return { center: new THREE.Vector3(0, 0, 0), size: new THREE.Vector3(45, 2, 30) };
    const box = new THREE.Box3().setFromObject(state.circuitGroup);
    if (box.isEmpty()) return { center: new THREE.Vector3(0, 0, 0), size: new THREE.Vector3(45, 2, 30) };
    const center = new THREE.Vector3(), size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    return { center, size };
}

/**
 * Devolve a largura visível (em píxeis) do painel lateral direito, ou 0 se estiver fechado.
 */
function getRightPanelWidth() {
    const panel = document.getElementById('details-sidebar')
        || document.getElementById('details-panel')
        || document.getElementById('sidebar')
        || document.querySelector('aside');
    if (!panel || panel.classList.contains('hidden')) return 0;

    const rect = panel.getBoundingClientRect();
    // Se o painel estiver recolhido para fora do ecrã (translate-x-full), a largura visível é 0
    const visibleW = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
    return visibleW;
}

export function fitCameraToCircuit(isTopDown = true) {
    const { center, size } = getCircuitBounds();
    const w = state.container.clientWidth;
    const h = state.container.clientHeight;
    const aspect = w / Math.max(1, h);

    const panelW = getRightPanelWidth();
    const visibleW = Math.max(200, w - panelW);
    const visibleRatioX = visibleW / Math.max(1, w);

    if (isTopDown) {
        // Modo 2D: Câmara Ortográfica pura de topo + Pan direto com botão esquerdo
        state.camera = orthoCamera;
        state.controls.object = orthoCamera;
        state.controls.enableRotate = false;
        state.controls.screenSpacePanning = true;
        state.controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
        state.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;

        updateOrthoFrustum(orthoCamera, w, h);

        // Ajusta o zoom à largura útil (sem o painel) e à altura do ecrã
        const zoomX = (ORTHO_FRUSTUM * aspect * visibleRatioX) / (Math.max(size.x, 12) * 1.25);
        const zoomZ = ORTHO_FRUSTUM / (Math.max(size.z, 10) * 1.25);
        orthoCamera.zoom = Math.max(0.3, Math.min(8, Math.min(zoomX, zoomZ)));

        // Desloca o alvo para a direita em metade da largura do painel (em unidades Three.js)
        const worldPerPx = (ORTHO_FRUSTUM * aspect) / (orthoCamera.zoom * Math.max(1, w));
        const offsetX = (panelW / 2) * worldPerPx;

        state.controls.target.set(center.x + offsetX, center.y, center.z);
        orthoCamera.position.set(center.x + offsetX, 100, center.z + 0.001);
        orthoCamera.updateProjectionMatrix();
    } else {
        // Modo 3D: Câmara de Perspetiva + Rotação com botão esquerdo
        const maxDim = Math.max(size.x / visibleRatioX, size.z, 20);
        const dist = maxDim * 1.15;

        state.camera = perspCamera;
        state.controls.object = perspCamera;
        state.controls.enableRotate = true;
        state.controls.screenSpacePanning = false;
        state.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
        state.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;

        const camDist = Math.hypot(dist * 0.85, dist * 0.72);
        const vFovRad = THREE.MathUtils.degToRad(perspCamera.fov);
        const worldW = 2 * camDist * Math.tan(vFovRad / 2) * aspect;
        const offsetX = (panelW / 2) * (worldW / Math.max(1, w));

        state.controls.target.set(center.x + offsetX, center.y, center.z);
        perspCamera.position.set(center.x + offsetX, dist * 0.85, center.z + dist * 0.72);
        perspCamera.updateProjectionMatrix();
    }
    state.controls.update();
}