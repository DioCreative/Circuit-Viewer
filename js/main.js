import { PRESETS } from './data/presets.js';
import { initThree, animate } from './render/scene.js';
import { bindUI, loadXMLString } from './ui/controls.js';
import { loadSettings, applySettings } from './ui/settings.js';
import { updateTimingDockLayout } from './ui/timingDiagram.js';

window.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    initThree();
    bindUI();
    applySettings({ skipRender: true });
    updateTimingDockLayout();
    loadXMLString(PRESETS.dlatch);
    animate();
});