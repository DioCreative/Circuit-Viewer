import * as THREE from 'three';

export const SCALE = 0.1;

export const state = {
    // Three.js core objects
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    gridHelper: null,
    darkGridHelper: null,
    circuitGroup: null,
    isDarkRender: false,

    // Interactive raycasting targets
    clickableInputs: [],
    clickableTransistors: [],
    clickableGates: [],
    clickableWires: [],
    clickableClockControls: [],
    draggingClockSlider: null,
    selectedHighlight: null,
    livePathHighlight: null,
    selectedItem: null,

    // Circuit & simulator state
    loadedCircuits: [],
    externalLibraries: new Map(), // normalizedFilename -> { fileName, circuits }
    activeCircuitIndex: 0,
    simulator: null,

    // View & simulation modes
    currentViewMode: 'simple', // 'simple' | 'detailed' | 'complete'
    completeSubMode: 'cmos',   // 'cmos' | 'gates'
    isInteractive: false,

    // Slow-motion propagation state
    isSlowMo: false,
    slowMoDelayMs: 700,        // 350 (0.5x) | 700 (0.25x) | 1400 (0.10x) | 0 (Manual)
    slowMoTimer: null,
    slowMoStepCount: 0,
    slowMoActive: false,

    // Timing diagram state
    timingHistory: [],
    timingCollapsed: false,

    // Viewport & pointer helpers
    container: null,
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    pointerDownPos: { x: 0, y: 0 },

    // UI helpers
    currentGuideTopic: 'nmos',
    toastTimer: null
};