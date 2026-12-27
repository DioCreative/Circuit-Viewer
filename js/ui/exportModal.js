import { state } from '../state.js';
import { applyThemeMaterials } from '../render/materials.js';
import { THEMES } from '../theme.js';
import { renderActiveCircuit } from '../render/renderer.js';
import { showToast } from './controls.js';

export const exportState = {
    format: 'png',        // 'png' | 'svg'
    withBg: true,         // true (solid) | false (transparent)
    theme: 'white',       // 'white' | 'black'
    scale: 2,             // 1 | 2 | 3
    showGrid: false
};

export function getSanitizedDefaultFilename() {
    const circName = (state.loadedCircuits[state.activeCircuitIndex]?.name || 'circuito')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
    const viewSuffix = state.currentViewMode === 'detailed'
        ? 'cmos'
        : (state.currentViewMode === 'complete' ? 'completa' : 'simples');
    return `${circName || 'circuito'}_${viewSuffix}`;
}

export function renderExportCanvas(scaleOverride = null) {
    const scale = scaleOverride || exportState.scale;
    const origW = state.container.clientWidth;
    const origH = state.container.clientHeight;
    const origPixelRatio = state.renderer.getPixelRatio();
    const origBg = state.scene.background;
    const origGridVis = state.gridHelper ? state.gridHelper.visible : false;
    const origDarkGridVis = state.darkGridHelper ? state.darkGridHelper.visible : false;
    const origHighlightVis = state.selectedHighlight ? state.selectedHighlight.visible : false;
    const origDark = state.isDarkRender;
    const useDark = exportState.theme === 'black';

    const targetW = Math.max(400, Math.round(origW * scale));
    const targetH = Math.max(300, Math.round(origH * scale));

    // Rebuild scene only if export theme differs from current live theme
    if (useDark !== origDark) {
        applyThemeMaterials(useDark);
        renderActiveCircuit(false);
    }

    // Configure grid & transparent clear color for compositing
    if (state.gridHelper) state.gridHelper.visible = exportState.showGrid && !useDark;
    if (state.darkGridHelper) state.darkGridHelper.visible = exportState.showGrid && useDark;
    if (state.selectedHighlight) state.selectedHighlight.visible = false;
    state.scene.background = null;
    state.renderer.setClearColor(0x000000, 0);
    state.renderer.setPixelRatio(1);
    state.renderer.setSize(targetW, targetH, false);
    if (state.camera.isPerspectiveCamera) state.camera.aspect = targetW / targetH;
    state.camera.updateProjectionMatrix();

    state.renderer.render(state.scene, state.camera);

    // Composite final canvas (either solid white/black or transparent)
    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetW;
    outCanvas.height = targetH;
    const outCtx = outCanvas.getContext('2d');

    if (exportState.withBg) {
        outCtx.fillStyle = useDark ? THEMES.dark.bgCss : THEMES.light.bgCss;
        outCtx.fillRect(0, 0, targetW, targetH);
    }
    outCtx.drawImage(state.renderer.domElement, 0, 0, targetW, targetH);

    // Restore live viewport theme state immediately
    if (useDark !== origDark) {
        applyThemeMaterials(origDark);
        renderActiveCircuit(false);
    }
    if (state.gridHelper) state.gridHelper.visible = origGridVis;
    if (state.darkGridHelper) state.darkGridHelper.visible = origDarkGridVis;
    if (state.selectedHighlight) state.selectedHighlight.visible = origHighlightVis;
    state.scene.background = origBg;
    state.renderer.setPixelRatio(origPixelRatio);
    state.renderer.setSize(origW, origH, false);
    if (state.camera.isPerspectiveCamera) state.camera.aspect = origW / origH;
    state.camera.updateProjectionMatrix();
    state.renderer.render(state.scene, state.camera);

    return outCanvas;
}

export function updateExportModalUI() {
    const activeCls = 'py-1.5 rounded-sm text-xs font-semibold bg-white text-gray-900 shadow-sm';
    const idleCls = 'py-1.5 rounded-sm text-xs font-medium text-gray-600 hover:text-gray-900';

    document.getElementById('btn-exp-fmt-png').className = exportState.format === 'png' ? activeCls : idleCls;
    document.getElementById('btn-exp-fmt-svg').className = exportState.format === 'svg' ? activeCls : idleCls;

    document.getElementById('btn-exp-bg-solid').className = exportState.withBg ? activeCls : idleCls;
    document.getElementById('btn-exp-bg-transparent').className = !exportState.withBg ? activeCls : idleCls;

    document.getElementById('btn-exp-theme-white').className = (exportState.theme === 'white' ? activeCls : idleCls) + ' inline-flex items-center justify-center gap-1.5';
    document.getElementById('btn-exp-theme-black').className = (exportState.theme === 'black' ? activeCls : idleCls) + ' inline-flex items-center justify-center gap-1.5';

    document.getElementById('export-ext-badge').textContent = `.${exportState.format}`;
    document.getElementById('btn-export-confirm-label').textContent = `Exportar ${exportState.format.toUpperCase()}`;

    const hintEl = document.getElementById('export-theme-hint');
    hintEl.textContent = exportState.theme === 'black'
        ? 'Cores adaptadas automaticamente (linhas e texto claros para fundo preto).'
        : 'Linhas escuras clássicas ideais para relatórios em fundo branco.';

    const previewFrame = document.getElementById('export-preview-frame');
    previewFrame.classList.remove('checkerboard-bg');
    if (!exportState.withBg) {
        previewFrame.classList.add('checkerboard-bg');
        previewFrame.style.backgroundColor = '';
    } else {
        previewFrame.style.backgroundColor = exportState.theme === 'black' ? THEMES.dark.bgCss : THEMES.light.bgCss;
    }

    // Render crisp 1× preview immediately
    const previewCanvas = renderExportCanvas(1);
    document.getElementById('export-preview-img').src = previewCanvas.toDataURL('image/png');

    const outW = Math.round(state.container.clientWidth * exportState.scale);
    const outH = Math.round(state.container.clientHeight * exportState.scale);
    document.getElementById('export-dims-badge').textContent = `${outW} × ${outH} px (${exportState.scale}×)`;
}

export function openExportModal() {
    const viewNames = {
        simple: 'Vista Simples',
        detailed: 'Vista Detalhada (CMOS)',
        complete: 'Vista Completa'
    };
    document.getElementById('export-view-subtitle').textContent =
        `Pré-visualização da ${viewNames[state.currentViewMode] || 'Vista Atual'} · ${state.loadedCircuits[state.activeCircuitIndex]?.name || ''}`;
    document.getElementById('export-filename').value = getSanitizedDefaultFilename();
    document.getElementById('export-modal').classList.remove('hidden');
    updateExportModalUI();
}

export function executeExport() {
    const rawName = (document.getElementById('export-filename').value || '').trim();
    const safeName = (rawName || getSanitizedDefaultFilename()).replace(/[\\/:*?"<>|]+/g, '_');
    const canvas = renderExportCanvas(exportState.scale);

    if (exportState.format === 'png') {
        const link = document.createElement('a');
        link.download = `${safeName}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast(`Imagem "${safeName}.png" exportada com sucesso.`);
    } else {
        const pngDataUrl = canvas.toDataURL('image/png');
        const bgRect = exportState.withBg
            ? `<rect width="100%" height="100%" fill="${exportState.theme === 'black' ? THEMES.dark.bgCss : THEMES.light.bgCss}"/>`
            : '';
        const svgContent = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">
    ${bgRect}
    <image width="${canvas.width}" height="${canvas.height}" href="${pngDataUrl}"/>
</svg>`;
        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${safeName}.svg`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`Ficheiro "${safeName}.svg" exportado com sucesso.`);
    }
    document.getElementById('export-modal').classList.add('hidden');
}