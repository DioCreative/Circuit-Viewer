import { THEORY_TABS, TOPIC_HTML } from '../data/theoryContent.js';
import { mountTransistorAnimation, stopTransistorAnimation } from './transistorAnim.js';

let activeTabId = THEORY_TABS[0]?.id || 'physics';
let activeTopicId = THEORY_TABS[0]?.topics[0]?.id || 'nmos';

function findTabForTopic(topicId) {
    for (const tab of THEORY_TABS) {
        if (tab.topics.some(t => t.id === topicId)) return tab.id;
    }
    return THEORY_TABS[0]?.id || 'physics';
}

function renderTabsBar() {
    const tabsBar = document.getElementById('theory-tabs-bar');
    const subEl = document.getElementById('theory-modal-subtitle');
    if (!tabsBar) return;

    const currentTab = THEORY_TABS.find(t => t.id === activeTabId) || THEORY_TABS[0];
    if (subEl) subEl.textContent = currentTab.subtitle;

    tabsBar.innerHTML = THEORY_TABS.map((tab) => {
        const active = tab.id === activeTabId;
        const cls = active
            ? 'px-4 py-2 text-xs font-semibold text-gray-900 border-b-2 border-gray-900 bg-white whitespace-nowrap'
            : 'px-4 py-2 text-xs font-medium text-gray-500 hover:text-gray-800 border-b-2 border-transparent whitespace-nowrap';
        return `<button type="button" data-theory-tab="${tab.id}" class="${cls}">${tab.label}</button>`;
    }).join('');

    tabsBar.querySelectorAll('[data-theory-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextTab = THEORY_TABS.find(t => t.id === btn.dataset.theoryTab);
            if (!nextTab) return;
            activeTabId = nextTab.id;
            selectTheoryTopic(nextTab.topics[0].id);
        });
    });
}

function renderSidebarNav() {
    const nav = document.getElementById('physics-nav');
    if (!nav) return;

    const currentTab = THEORY_TABS.find(t => t.id === activeTabId) || THEORY_TABS[0];
    nav.innerHTML = currentTab.topics.map((topic) => {
        const active = topic.id === activeTopicId;
        const cls = active
            ? 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-semibold cad-btn-active whitespace-nowrap'
            : 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-medium text-gray-700 hover:bg-gray-200 whitespace-nowrap';
        return `<button type="button" data-topic="${topic.id}" class="${cls}">${topic.title}</button>`;
    }).join('');

    nav.querySelectorAll('.physics-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => selectTheoryTopic(btn.dataset.topic));
    });
}

export function selectTheoryTopic(topicId = 'nmos') {
    stopTransistorAnimation();
    activeTopicId = TOPIC_HTML[topicId] ? topicId : 'nmos';
    activeTabId = findTabForTopic(activeTopicId);

    renderTabsBar();
    renderSidebarNav();

    const contentEl = document.getElementById('physics-content');
    if (!contentEl) return;

    contentEl.innerHTML = TOPIC_HTML[activeTopicId] || '';
    contentEl.scrollTop = 0;

    if (activeTopicId === 'nmos' || activeTopicId === 'pmos') {
        const mountEl = contentEl.querySelector('#transistor-anim-mount');
        if (mountEl) mountTransistorAnimation(mountEl, activeTopicId);
    }
}

export function openTheoryModal(topicId = 'nmos') {
    const modal = document.getElementById('physics-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    selectTheoryTopic(topicId);
}

export function closeTheoryModal() {
    stopTransistorAnimation();
    document.getElementById('physics-modal')?.classList.add('hidden');
}

export function bindTheoryModalUI() {
    document.getElementById('btn-open-physics')?.addEventListener('click', () => openTheoryModal('nmos'));
    document.getElementById('btn-open-propagation-theory')?.addEventListener('click', () => openTheoryModal('propagation'));
    document.getElementById('btn-close-physics')?.addEventListener('click', closeTheoryModal);
    document.getElementById('physics-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'physics-modal') closeTheoryModal();
    });
}

export { THEORY_TABS };
export const openPhysicsModal = openTheoryModal;
export const selectPhysicsTopic = selectTheoryTopic;