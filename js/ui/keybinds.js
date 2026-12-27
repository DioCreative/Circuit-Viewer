const STORAGE_KEY = 'logisim_cmos_keybinds_v1';

export const KEYBIND_DEFS = [
    { id: 'viewSimple',        label: 'Vista Simples',                             defaultKey: '1' },
    { id: 'viewDetailed',      label: 'Vista Detalhada (CMOS)',                    defaultKey: '2' },
    { id: 'viewComplete',      label: 'Vista Completa',                            defaultKey: '3' },
    { id: 'centerCamera',      label: 'Centrar Câmara',                            defaultKey: 'c' },
    { id: 'toggleCameraMode',  label: 'Alternar Câmara 2D / 3D',                   defaultKey: 'v' },
    { id: 'toggleInteractive', label: 'Ligar / Desligar Modo Interativo',          defaultKey: 'i' },
    { id: 'toggleSlowMo',      label: 'Ligar / Desligar Câmara Lenta',             defaultKey: 's' },
    { id: 'actionSpace',       label: 'Play/Pause Clock ou +1 Passo (Câm. Lenta)', defaultKey: 'Space' },
    { id: 'toggleSidebar',     label: 'Abrir / Fechar Painel Lateral',             defaultKey: 'p' },
    { id: 'openExport',        label: 'Abrir Janela de Exportação',                defaultKey: 'e' },
    { id: 'toggleGrid',        label: 'Mostrar / Ocultar Grelha',                  defaultKey: 'g' }
];

export const DEFAULT_KEYBINDS = Object.fromEntries(
    KEYBIND_DEFS.map(d => [d.id, d.defaultKey])
);

export const keybinds = { ...DEFAULT_KEYBINDS };

let capturingActionId = null;

export function isCapturingKeybind() {
    return capturingActionId !== null;
}

export function loadKeybinds() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
            KEYBIND_DEFS.forEach(({ id, defaultKey }) => {
                if (typeof parsed[id] === 'string' && parsed[id].trim()) {
                    keybinds[id] = parsed[id];
                } else {
                    keybinds[id] = defaultKey;
                }
            });
        }
    } catch (err) {
        console.warn('Erro ao ler keybinds guardadas:', err);
    }
}

export function saveKeybinds() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(keybinds));
    } catch (err) {
        console.warn('Erro ao guardar keybinds:', err);
    }
}

export function resetKeybinds() {
    Object.assign(keybinds, DEFAULT_KEYBINDS);
    capturingActionId = null;
    saveKeybinds();
    renderKeybindsList();
}

export function formatKeyLabel(k) {
    if (!k) return '—';
    if (k === 'Space' || k === ' ') return 'Espaço';
    if (k.length === 1) return k.toUpperCase();
    return k;
}

export function normalizeEventKey(e) {
    if (e.code === 'Space' || e.key === ' ') return 'Space';
    if (e.key && e.key.length === 1) return e.key.toLowerCase();
    return e.key || '';
}

export function matchesKeybind(e, actionId) {
    const bound = keybinds[actionId];
    if (!bound) return false;
    if (bound === 'Space') return e.code === 'Space' || e.key === ' ';
    return (e.key || '').toLowerCase() === bound.toLowerCase();
}

function getConflictingKeys() {
    const counts = new Map();
    Object.values(keybinds).forEach((k) => {
        const norm = (k || '').toLowerCase();
        if (!norm) return;
        counts.set(norm, (counts.get(norm) || 0) + 1);
    });
    const conflicts = new Set();
    counts.forEach((cnt, norm) => {
        if (cnt > 1) conflicts.add(norm);
    });
    return conflicts;
}

export function renderKeybindsList() {
    const container = document.getElementById('settings-keybinds-list');
    if (!container) return;

    const conflicts = getConflictingKeys();
    container.innerHTML = '';

    KEYBIND_DEFS.forEach(({ id, label }) => {
        const isListening = capturingActionId === id;
        const normKey = (keybinds[id] || '').toLowerCase();
        const isConflict = conflicts.has(normKey);

        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-3 py-1.5 px-2.5 rounded border border-gray-200 bg-gray-50';

        const lbl = document.createElement('span');
        lbl.className = 'text-xs text-gray-700 font-medium';
        lbl.textContent = label;

        const btn = document.createElement('button');
        btn.type = 'button';
        let stateCls = 'cad-btn';
        if (isListening) {
            stateCls = 'keybind-listening';
        } else if (isConflict) {
            stateCls = 'interactive-on';
        }
        btn.className = `${stateCls} px-2.5 py-1 rounded text-[11px] font-mono-code font-semibold min-w-[74px] text-center`;
        btn.textContent = formatKeyLabel(keybinds[id]);
        btn.title = isListening
            ? 'Prima a nova tecla (Esc para cancelar)'
            : (isConflict ? 'Conflito: esta tecla está atribuída a mais do que uma ação' : 'Clique para alterar este atalho');

        btn.addEventListener('click', () => {
            capturingActionId = isListening ? null : id;
            renderKeybindsList();
        });

        row.appendChild(lbl);
        row.appendChild(btn);
        container.appendChild(row);
    });
}

export function bindKeybindsSettingsUI() {
    loadKeybinds();
    renderKeybindsList();

    const tabGeneral = document.getElementById('settings-tab-general');
    const tabKeybinds = document.getElementById('settings-tab-keybinds');
    const panelGeneral = document.getElementById('settings-panel-general');
    const panelKeybinds = document.getElementById('settings-panel-keybinds');

    const activeCls = 'flex-1 py-2 text-xs font-semibold text-gray-900 border-b-2 border-gray-900 bg-white';
    const idleCls = 'flex-1 py-2 text-xs font-medium text-gray-500 hover:text-gray-800 border-b-2 border-transparent';

    const setTab = (tab) => {
        capturingActionId = null;
        if (tab === 'keybinds') {
            if (tabGeneral) tabGeneral.className = idleCls;
            if (tabKeybinds) tabKeybinds.className = activeCls;
            panelGeneral?.classList.add('hidden');
            panelKeybinds?.classList.remove('hidden');
            renderKeybindsList();
        } else {
            if (tabGeneral) tabGeneral.className = activeCls;
            if (tabKeybinds) tabKeybinds.className = idleCls;
            panelKeybinds?.classList.add('hidden');
            panelGeneral?.classList.remove('hidden');
        }
    };

    tabGeneral?.addEventListener('click', () => setTab('general'));
    tabKeybinds?.addEventListener('click', () => setTab('keybinds'));

    // Também repor atalhos ao carregar em "Repor Padrões" nas Definições
    document.getElementById('btn-settings-reset')?.addEventListener('click', () => {
        resetKeybinds();
    });

    // Captura global da nova tecla quando o utilizador clica num botão de atalho
    window.addEventListener('keydown', (e) => {
        if (!capturingActionId) return;
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
            capturingActionId = null;
            renderKeybindsList();
            return;
        }
        if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
            return;
        }

        const newKey = normalizeEventKey(e);
        if (!newKey) return;

        // Atribui diretamente a nova tecla (se houver conflito, ambos os botões ficam destacados a vermelho)
        keybinds[capturingActionId] = newKey;
        capturingActionId = null;
        saveKeybinds();
        renderKeybindsList();
    }, true);
}