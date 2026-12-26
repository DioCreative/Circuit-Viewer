import { PRESETS } from './data/presets.js';
import { initThree, animate } from './render/scene.js';
import { bindUI, loadXMLString } from './ui/controls.js';
import { updateTimingDockLayout } from './ui/timingDiagram.js';

window.addEventListener('DOMContentLoaded', () => {
    initThree();
    bindUI();
    updateTimingDockLayout();
    loadXMLString(PRESETS.dlatch);
    animate();
});
