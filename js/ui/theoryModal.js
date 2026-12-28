import { THEORY_TABS, TOPIC_HTML } from '../data/theoryContent.js';
import { mountTransistorAnimation, stopTransistorAnimation } from './transistorAnim.js';

let hasValidatedTheoryContent = false;

function validateTheoryContentDistribution() {
    if (hasValidatedTheoryContent) return;
    hasValidatedTheoryContent = true;

    const declaredIds = new Set();

    for (const tab of THEORY_TABS || []) {
        for (const topic of tab.topics || []) {
            declaredIds.add(topic.id);
            if (!Object.prototype.hasOwnProperty.call(TOPIC_HTML || {}, topic.id)) {
                console.warn(
                    `[theoryModal] Tópico "${topic.id}" (${topic.title}) na aba "${tab.label}" não tem conteúdo em TOPIC_HTML.`
                );
            }
        }
    }

    for (const key of Object.keys(TOPIC_HTML || {})) {
        if (!declaredIds.has(key)) {
            console.warn(
                `[theoryModal] Conteúdo "${key}" existe em TOPIC_HTML mas não está declarado em THEORY_TABS.`
            );
        }
    }
}

let activeTabId = THEORY_TABS[0]?.id || 'physics';
let activeTopicId = THEORY_TABS[0]?.topics[0]?.id || 'nmos';
let searchQuery = '';

function normalizeText(str = '') {
    return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function stripHtml(html = '') {
    return String(html)
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeRegExp(str = '') {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightHtmlText(html, query) {
    const q = query.trim();
    if (!q) return html;

    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.length) return html;

    const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
    const container = document.createElement('div');
    container.innerHTML = html;

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.trim()) {
            textNodes.push(node);
        }
    }

    textNodes.forEach((textNode) => {
        const raw = textNode.nodeValue;
        pattern.lastIndex = 0;
        if (!pattern.test(raw)) return;

        const frag = document.createDocumentFragment();
        let lastIndex = 0;
        pattern.lastIndex = 0;
        let match;

        while ((match = pattern.exec(raw)) !== null) {
            if (match.index > lastIndex) {
                frag.appendChild(document.createTextNode(raw.slice(lastIndex, match.index)));
            }
            const mark = document.createElement('mark');
            mark.className = 'bg-amber-200/80 text-gray-900 px-0.5 rounded-sm font-medium';
            mark.textContent = match[0];
            frag.appendChild(mark);
            lastIndex = match.index + match[0].length;
        }

        if (lastIndex < raw.length) {
            frag.appendChild(document.createTextNode(raw.slice(lastIndex)));
        }

        textNode.parentNode?.replaceChild(frag, textNode);
    });

    return container.innerHTML;
}

function getSearchMatches(rawQuery) {
    const normQuery = normalizeText(rawQuery);
    if (!normQuery) return [];

    const terms = normQuery.split(/\s+/).filter(Boolean);
    const results = [];

    for (const tab of THEORY_TABS) {
        for (const topic of tab.topics) {
            const html = TOPIC_HTML[topic.id] || '';
            const plain = stripHtml(html);
            const haystack = normalizeText(`${tab.label} ${topic.title} ${plain}`);
            const allMatch = terms.every((t) => haystack.includes(t));
            if (allMatch) {
                results.push({
                    id: topic.id,
                    title: topic.title,
                    tabId: tab.id,
                    tabLabel: tab.label
                });
            }
        }
    }

    return results;
}

function findTabForTopic(topicId) {
    for (const tab of THEORY_TABS) {
        if (tab.topics.some((t) => t.id === topicId)) return tab.id;
    }
    return THEORY_TABS[0]?.id || 'physics';
}

function renderTabsBar() {
    const tabsBar = document.getElementById('theory-tabs-bar');
    const subEl = document.getElementById('theory-modal-subtitle');
    if (!tabsBar) return;

    const currentTab = THEORY_TABS.find((t) => t.id === activeTabId) || THEORY_TABS[0];
    if (subEl) {
        subEl.textContent = searchQuery.trim()
            ? `A filtrar em todas as abas por "${searchQuery.trim()}"`
            : currentTab.subtitle;
    }

    tabsBar.innerHTML = THEORY_TABS.map((tab) => {
        const active = !searchQuery.trim() && tab.id === activeTabId;
        const cls = active
            ? 'px-4 py-2 text-xs font-semibold text-gray-900 border-b-2 border-gray-900 bg-white whitespace-nowrap'
            : 'px-4 py-2 text-xs font-medium text-gray-500 hover:text-gray-800 border-b-2 border-transparent whitespace-nowrap';
        return `<button type="button" data-theory-tab="${tab.id}" class="${cls}">${tab.label}</button>`;
    }).join('');

    tabsBar.querySelectorAll('[data-theory-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextTab = THEORY_TABS.find((t) => t.id === btn.dataset.theoryTab);
            if (!nextTab) return;
            clearSearch(false);
            activeTabId = nextTab.id;
            selectTheoryTopic(nextTab.topics[0].id);
        });
    });
}

function renderSidebarNav(matches = []) {
    const nav = document.getElementById('physics-nav');
    if (!nav) return;

    const hasQuery = Boolean(searchQuery.trim());
    if (hasQuery) {
        if (!matches.length) {
            nav.innerHTML = `<div class="px-3 py-4 text-[11px] text-gray-500">Nenhum tópico encontrado.</div>`;
            return;
        }

        nav.innerHTML = matches.map((item) => {
            const active = item.id === activeTopicId;
            const cls = active
                ? 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-semibold cad-btn-active flex flex-col gap-0.5'
                : 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-medium text-gray-700 hover:bg-gray-200 flex flex-col gap-0.5';
            return `
                <button type="button" data-topic="${item.id}" class="${cls}">
                    <span>${item.title}</span>
                    <span class="text-[10px] opacity-70 font-normal">${item.tabLabel}</span>
                </button>
            `;
        }).join('');
    } else {
        const currentTab = THEORY_TABS.find((t) => t.id === activeTabId) || THEORY_TABS[0];
        nav.innerHTML = currentTab.topics.map((topic) => {
            const active = topic.id === activeTopicId;
            const cls = active
                ? 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-semibold cad-btn-active whitespace-nowrap'
                : 'physics-nav-btn text-left px-3 py-2 rounded text-xs font-medium text-gray-700 hover:bg-gray-200 whitespace-nowrap';
            return `<button type="button" data-topic="${topic.id}" class="${cls}">${topic.title}</button>`;
        }).join('');
    }

    nav.querySelectorAll('.physics-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => selectTheoryTopic(btn.dataset.topic));
    });
}

function updateSearchUI(matches) {
    const input = document.getElementById('theory-search-input');
    const clearBtn = document.getElementById('theory-search-clear');
    const countEl = document.getElementById('theory-search-count');
    const hasQuery = Boolean(searchQuery.trim());

    if (input && input.value !== searchQuery) {
        input.value = searchQuery;
    }
    clearBtn?.classList.toggle('hidden', !hasQuery);

    if (countEl) {
        if (!hasQuery) {
            countEl.classList.add('hidden');
            countEl.textContent = '';
        } else {
            countEl.classList.remove('hidden');
            countEl.textContent = `${matches.length} ${matches.length === 1 ? 'resultado' : 'resultados'}`;
        }
    }
}

export function clearSearch(rerender = true) {
    searchQuery = '';
    if (rerender) {
        selectTheoryTopic(activeTopicId);
    }
}

export function selectTheoryTopic(topicId = 'nmos') {
    stopTransistorAnimation();

    const hasQuery = Boolean(searchQuery.trim());
    const matches = hasQuery ? getSearchMatches(searchQuery) : [];
    updateSearchUI(matches);

    if (hasQuery) {
        if (matches.length > 0) {
            const found = matches.find((m) => m.id === topicId) || matches[0];
            activeTopicId = found.id;
            activeTabId = found.tabId;
        }
    } else {
        activeTopicId = TOPIC_HTML[topicId] ? topicId : 'nmos';
        activeTabId = findTabForTopic(activeTopicId);
    }

    renderTabsBar();
    renderSidebarNav(matches);

    const contentEl = document.getElementById('physics-content');
    if (!contentEl) return;

    if (hasQuery && matches.length === 0) {
        contentEl.innerHTML = `
            <div class="py-10 text-center space-y-2">
                <p class="text-sm font-semibold text-gray-800">Sem resultados para "${searchQuery.trim()}"</p>
                <p class="text-xs text-gray-500">Experimenta termos como <code>De Morgan</code>, <code>Latch D</code>, <code>setup</code> ou <code>PMOS</code>.</p>
                <button type="button" id="theory-empty-clear-btn" class="cad-btn px-3 py-1.5 rounded text-xs font-medium mt-2">
                    Limpar filtro
                </button>
            </div>
        `;
        contentEl.querySelector('#theory-empty-clear-btn')?.addEventListener('click', () => clearSearch(true));
        return;
    }

    const baseHtml = TOPIC_HTML[activeTopicId] || '';
    contentEl.innerHTML = hasQuery ? highlightHtmlText(baseHtml, searchQuery) : baseHtml;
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
    validateTheoryContentDistribution();

    document.getElementById('btn-open-physics')?.addEventListener('click', () => openTheoryModal('nmos'));
    document.getElementById('btn-open-propagation-theory')?.addEventListener('click', () => openTheoryModal('propagation'));
    document.getElementById('btn-close-physics')?.addEventListener('click', closeTheoryModal);
    document.getElementById('physics-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'physics-modal') closeTheoryModal();
    });

    const searchInput = document.getElementById('theory-search-input');
    const clearBtn = document.getElementById('theory-search-clear');

    searchInput?.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        const matches = getSearchMatches(searchQuery);
        const nextId = matches.some((m) => m.id === activeTopicId)
            ? activeTopicId
            : (matches[0]?.id || activeTopicId);
        selectTheoryTopic(nextId);
    });

    searchInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && searchQuery) {
            e.stopPropagation();
            clearSearch(true);
        }
    });

    clearBtn?.addEventListener('click', () => {
        clearSearch(true);
        searchInput?.focus();
    });
}

export { THEORY_TABS };
export const openPhysicsModal = openTheoryModal;
export const selectPhysicsTopic = selectTheoryTopic;