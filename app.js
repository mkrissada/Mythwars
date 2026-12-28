// =========================================================================
// MYTHWARS COMMAND CENTER — 4-TAB APPLICATION ENGINE
// Data Layer 1: BASE_HEROES_DATA (530 pure base heroes from heroes_base.js)
// Data Layer 2: MY_ROSTER_DATA   (263 personal roster units from my_roster_data.js)
// =========================================================================

const ELEMENT_META = {
    Fire:   { emoji: '🔥', color: '#ff4757', counterBy: 'Ice',    strongVs: 'Nature' },
    Nature: { emoji: '🌿', color: '#2ed573', counterBy: 'Fire',   strongVs: 'Ice' },
    Ice:    { emoji: '❄️', color: '#1e90ff', counterBy: 'Nature', strongVs: 'Fire' },
    Dark:   { emoji: '🌑', color: '#a55eea', counterBy: 'Holy',   strongVs: 'Holy' },
    Holy:   { emoji: '✨', color: '#ffa502', counterBy: 'Dark',   strongVs: 'Dark' }
};

// Build fast lookup map from Base Compendium by normalized name
const BASE_HERO_MAP = new Map();
BASE_HEROES_DATA.forEach(h => {
    BASE_HERO_MAP.set((h.name || '').toLowerCase().trim(), h);
});

function lookupBaseHero(rosterItemOrName) {
    if (!rosterItemOrName) return null;
    const baseName = typeof rosterItemOrName === 'string'
        ? rosterItemOrName
        : (rosterItemOrName.baseName || rosterItemOrName.name || '');
    const clean = baseName.toLowerCase().trim();
    if (BASE_HERO_MAP.has(clean)) return BASE_HERO_MAP.get(clean);
    // Fallback without spaces/punctuation
    const alnum = clean.replace(/[^a-z0-9]/g, '');
    for (const [k, v] of BASE_HERO_MAP.entries()) {
        if (k.replace(/[^a-z0-9]/g, '') === alnum) return v;
    }
    return null;
}

function normalizeSearchStr(str) {
    return (str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function levenshteinDistance(a, b) {
    const m = a.length, n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
        let prev = dp[0];
        dp[0] = i;
        for (let j = 1; j <= n; j++) {
            const temp = dp[j];
            dp[j] = a[i - 1] === b[j - 1]
                ? prev
                : 1 + Math.min(prev, dp[j], dp[j - 1]);
            prev = temp;
        }
    }
    return dp[n];
}

function fuzzyScore(rawQuery, rawTarget) {
    const q = normalizeSearchStr(rawQuery);
    const t = normalizeSearchStr(rawTarget);
    if (!q) return 1;
    if (!t) return 0;

    if (t === q) return 100;
    if (t.startsWith(q)) return 90;
    if (t.includes(q)) return 75;

    const qClean = q.replace(/[^a-z0-9]/g, '');
    const tClean = t.replace(/[^a-z0-9]/g, '');
    if (qClean && tClean.includes(qClean)) return 72;

    // Fuzzy edit distance on whole string or individual words / prefixes (for typos like "odyseus")
    if (qClean.length >= 3) {
        const maxDist = qClean.length >= 6 ? 2 : 1;
        const words = t.split(/[\s\-_()]+/).filter(Boolean);
        let bestDist = Infinity;
        for (const w of [tClean, ...words]) {
            const wClean = w.replace(/[^a-z0-9]/g, '');
            if (!wClean) continue;
            const prefix = wClean.slice(0, qClean.length + 1);
            const dFull = levenshteinDistance(qClean, wClean);
            const dPref = levenshteinDistance(qClean, prefix);
            bestDist = Math.min(bestDist, dFull, dPref);
        }
        if (bestDist <= maxDist) return 60 - bestDist * 15;
    }

    // Ordered subsequence match (e.g., "ldv" -> "Leonardo da Vinci")
    if (qClean.length >= 2) {
        let qi = 0;
        for (let ti = 0; ti < tClean.length && qi < qClean.length; ti++) {
            if (tClean[ti] === qClean[qi]) qi++;
        }
        if (qi === qClean.length) return 40;
    }

    return 0;
}

function getSpeedClass(speed) {
    const s = (speed || '').toLowerCase();
    if (s.includes('very fast')) return 'speed-vfast';
    if (s.includes('fast')) return 'speed-fast';
    if (s.includes('average')) return 'speed-avg';
    if (s.includes('very slow')) return 'speed-vslow';
    if (s.includes('slow')) return 'speed-slow';
    return 'speed-avg';
}

// =========================================================================
// MAIN 4-TAB NAVIGATION
// =========================================================================
function switchMainTab(tabId, btnEl) {
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-tab-btn').forEach(b => b.classList.remove('active'));
    const target = document.getElementById(tabId);
    if (target) target.classList.add('active');
    if (btnEl) btnEl.classList.add('active');
}

// =========================================================================
// TAB 1: PUBLIC BASE COMPENDIUM (PURE BASE DATA — NO PERSONAL ROSTER MIXED)
// =========================================================================
const COMP_STATE_KEY = 'mythwars_comp_state_v1';
let compElmFilter = 'all';
let compRoleFilter = 'all';
let compSpeedFilter = 'all';
let compClassFilter = 'all';
let compSortMode = 'recent';
let compSearchQuery = '';
let pendingCompScrollY = 0;
let compRandomOrderMap = new Map();

function reshuffleCompendiumOrder() {
    const names = BASE_HEROES_DATA.map(h => h.name);
    for (let i = names.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = names[i];
        names[i] = names[j];
        names[j] = tmp;
    }
    compRandomOrderMap = new Map(names.map((n, idx) => [n, idx]));
}

function saveCompendiumState() {
    try {
        sessionStorage.setItem(COMP_STATE_KEY, JSON.stringify({
            elm: compElmFilter,
            role: compRoleFilter,
            speed: compSpeedFilter,
            heroClass: compClassFilter,
            sortMode: compSortMode,
            search: compSearchQuery,
            scrollY: window.scrollY || 0
        }));
    } catch (e) {}
}

function syncCompendiumFilterControls() {
    document.querySelectorAll('#compElementBtns .filter-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.elm === compElmFilter);
    });
    document.getElementById('compSearch').value = compSearchQuery;
    syncSearchClearButtons();
    document.getElementById('compRoleSelect').value = compRoleFilter;
    document.getElementById('compSpeedSelect').value = compSpeedFilter;
    document.getElementById('compClassSelect').value = compClassFilter;
    document.getElementById('compSortSelect').value = compSortMode;
}

function applyCompendiumQuickFilter(kind, value) {
    compElmFilter = kind === 'elm' ? value : 'all';
    compRoleFilter = kind === 'role' ? value : 'all';
    compSpeedFilter = kind === 'speed' ? value : 'all';
    compClassFilter = kind === 'class' ? value : 'all';
    compSearchQuery = '';
    pendingCompScrollY = 0;

    const modal = document.getElementById('heroModal');
    if (modal) modal.classList.remove('open');

    const compTabBtn = document.querySelector('.tab-btn[data-tab="compendium"]');
    if (compTabBtn && !compTabBtn.classList.contains('active')) {
        compTabBtn.click();
    }

    syncCompendiumFilterControls();
    renderCompendium();
    saveCompendiumState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function restoreCompendiumState() {
    try {
        const params = new URLSearchParams(window.location.search);
        const qElm = params.get('elm');
        const qSpeed = params.get('speed');
        const qClass = params.get('class');
        const qRole = params.get('role');
        if (qElm || qSpeed || qClass || qRole) {
            compElmFilter = qElm || 'all';
            compSpeedFilter = qSpeed || 'all';
            compClassFilter = qClass || 'all';
            compRoleFilter = qRole || 'all';
            compSearchQuery = '';
            pendingCompScrollY = 0;
            syncCompendiumFilterControls();
            try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
            return;
        }

        const raw = sessionStorage.getItem(COMP_STATE_KEY);
        if (!raw) return;
        const st = JSON.parse(raw);
        if (!st || typeof st !== 'object') return;
        if (st.elm) compElmFilter = st.elm;
        if (st.role) compRoleFilter = st.role;
        if (st.speed) compSpeedFilter = st.speed;
        if (st.heroClass) compClassFilter = st.heroClass;
        if (st.sortMode) compSortMode = st.sortMode;
        if (typeof st.search === 'string') compSearchQuery = st.search;
        if (typeof st.scrollY === 'number') pendingCompScrollY = st.scrollY;

        syncCompendiumFilterControls();
    } catch (e) {}
}

function openCompendiumHeroPage(e, encodedName) {
    saveCompendiumState();
    const hero = lookupBaseHero(decodeURIComponent(encodedName));
    if (hero && typeof recordRecentViewedHero === 'function') {
        recordRecentViewedHero(hero.name);
    }
    const isSS = hero && hero._cardVariant === 'ss' && hero.has_soul_swap;
    const url = `hero.html?name=${encodedName}${isSS ? '&form=ss' : ''}`;
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        window.open(url, '_blank');
    } else {
        window.location.href = url;
    }
}

function renderCompendium() {
    const grid = document.getElementById('compCardsGrid');
    const counter = document.getElementById('compCounter');

    const filtered = BASE_HEROES_DATA.filter(h => {
        if (compElmFilter === 'hotm' && !h.is_hotm) return false;
        if (compElmFilter === 'ss' && !h.has_soul_swap) return false;
        if (compElmFilter === 'reviewed' && !(typeof heroHasFullReview === 'function' && heroHasFullReview(h.name))) return false;
        if (['Fire', 'Nature', 'Ice', 'Dark', 'Holy'].includes(compElmFilter) && h.element !== compElmFilter) {
            return false;
        }
        if (compRoleFilter !== 'all') {
            if (!(h.roles || []).includes(compRoleFilter)) return false;
        }
        if (compSpeedFilter !== 'all') {
            if (!(h.mana_speed || '').toLowerCase().includes(compSpeedFilter.toLowerCase())) return false;
        }
        if (compClassFilter !== 'all') {
            if ((h.class || '').toLowerCase() !== compClassFilter.toLowerCase()) return false;
        }
        if (compSearchQuery) {
            const q = compSearchQuery.toLowerCase();
            const inName = (h.name || '').toLowerCase().includes(q) || normalizeSearchStr(h.name).includes(normalizeSearchStr(compSearchQuery));
            const inTitle = (h.title || '').toLowerCase().includes(q);
            const inSkill = (h.special_skill || '').toLowerCase().includes(q);
            const inDesc = (h.special_description || []).some(line => line.toLowerCase().includes(q));
            const inPass = (h.passive_description || []).some(line => line.toLowerCase().includes(q));
            if (!inName && !inTitle && !inSkill && !inDesc && !inPass) return false;
        }
        return true;
    });

    const btnReshuffle = document.getElementById('btnReshuffleComp');
    if (btnReshuffle) {
        btnReshuffle.style.display = compSortMode === 'random' ? 'inline-block' : 'none';
    }
    if (compSortMode === 'random') {
        if (compRandomOrderMap.size === 0) reshuffleCompendiumOrder();
        filtered.sort((a, b) => (compRandomOrderMap.get(a.name) ?? 9999) - (compRandomOrderMap.get(b.name) ?? 9999));
    } else if (compSortMode === 'recent') {
        const recentList = (typeof getRecentViewedHeroes === 'function') ? getRecentViewedHeroes() : [];
        const recentRank = new Map(recentList.map((n, idx) => [n, idx]));
        filtered.sort((a, b) => {
            const ra = recentRank.has(a.name) ? recentRank.get(a.name) : Number.MAX_SAFE_INTEGER;
            const rb = recentRank.has(b.name) ? recentRank.get(b.name) : Number.MAX_SAFE_INTEGER;
            if (ra !== rb) return ra - rb;
            return (a.name || '').localeCompare(b.name || '');
        });
    } else if (compSortMode === 'power-desc') {
        filtered.sort((a, b) => (b.max_power || 0) - (a.max_power || 0) || (a.name || '').localeCompare(b.name || ''));
    } else {
        filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    counter.textContent = `แสดง ${filtered.length} / ${BASE_HEROES_DATA.length} ฮีโร่พื้นฐาน`;

    if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:var(--text-muted);">ไม่พบฮีโร่พื้นฐานที่ตรงกับเงื่อนไข</div>`;
        return;
    }

    grid.innerHTML = filtered.map(h => {
        const elemClass = (h.element || 'fire').toLowerCase() + '-card';
        const isSS = h._cardVariant === 'ss';
        const thumbFile = (isSS && h.ss_thumb) ? h.ss_thumb : h.thumb;
        const thumbHtml = thumbFile
            ? `<img src="thumbs/${thumbFile}" alt="${h.name}" class="card-thumb" loading="lazy">`
            : `<div class="card-thumb-placeholder">${h.element_emoji || '⚔️'}</div>`;

        const ssBadge = h.has_soul_swap
            ? `<div class="card-ss-badge" onclick="toggleCompCardSS(event, '${h.name.replace(/'/g, "\\'")}')">${isSS ? '⚡ ร่าง SS' : '🔄 ดูร่าง SS'}</div>`
            : '';

        const hotmBadge = h.is_hotm
            ? `<div class="card-top-right-badge" style="color:#f1c40f; border-color:rgba(241,196,15,0.4);">⚡ HotM</div>`
            : '';

        const reviewBadge = (typeof heroHasFullReview === 'function' && heroHasFullReview(h.name))
            ? `<div class="card-review-badge">📝 มีรีวิว</div>`
            : '';

        const powerText = (h.min_power && h.max_power)
            ? `⚡ Base: ${h.min_power}–${h.max_power}`
            : '';

        const rolesHtml = (h.roles && h.roles.length > 0)
            ? `<div class="role-tags-wrap">${h.roles.map(r => `<span class="role-tag">${r}</span>`).join('')}</div>`
            : '';

        return `
            <div class="myth-card ${elemClass}" onclick="openCompendiumHeroPage(event, '${encodeURIComponent(h.name)}')">
                <div class="card-top">
                    ${thumbHtml}
                    <div class="card-elm-badge">${h.element_emoji || ''}</div>
                    ${ssBadge}
                    ${hotmBadge}
                    ${reviewBadge}
                    <div class="card-speed-badge ${getSpeedClass(h.mana_speed)}">${h.mana_speed || 'Average'}</div>
                </div>
                <div class="card-body">
                    <div class="card-name">${h.name}</div>
                    <div class="card-title">${h.title || h.special_skill || '—'}</div>
                    <div class="card-meta-strip">
                        <span class="card-power-tag">${powerText}</span>
                        <span class="card-class-tag">${h.class ? '🛡️ ' + h.class : ''}</span>
                    </div>
                    ${rolesHtml}
                </div>
            </div>
        `;
    }).join('');
}

function toggleCompCardSS(e, heroName) {
    e.stopPropagation();
    const hero = BASE_HEROES_DATA.find(h => h.name === heroName);
    if (!hero) return;
    hero._cardVariant = hero._cardVariant === 'ss' ? 'base' : 'ss';
    renderCompendium();
}

// =========================================================================
// TAB 2: MY ROSTER (263 PERSONAL HERO INSTANCES FROM 'Heroes' SHEET)
// =========================================================================
let rosterViewMode = 'cards'; // 'cards' | 'table'
let rosterElmFilter = 'all';
let rosterStatusFilter = 'all';
let rosterEvoFilter = 'all';
let rosterLbFilter = 'all';
let rosterClassFilter = 'all';
let rosterSortMode = 'power-desc';
let rosterSearchQuery = '';

function setRosterViewMode(mode) {
    rosterViewMode = mode;
    document.getElementById('btnViewCards').classList.toggle('active', mode === 'cards');
    document.getElementById('btnViewTable').classList.toggle('active', mode === 'table');
    document.getElementById('rosterCardsContainer').style.display = mode === 'cards' ? 'grid' : 'none';
    document.getElementById('rosterTableContainer').style.display = mode === 'table' ? 'block' : 'none';
    renderMyRoster();
}

function renderRosterSummaryStats() {
    const total = MY_ROSTER_DATA.length;
    const totalPower = MY_ROSTER_DATA.reduce((sum, r) => sum + (r.nowPower || 0), 0);
    const evo4Count = MY_ROSTER_DATA.filter(r => r.evolve === 4).length;
    const lb85Count = MY_ROSTER_DATA.filter(r => String(r.level) === '85').length;
    const perfectFullPlus = MY_ROSTER_DATA.filter(r => r.status === 'Perfect' || r.status === 'Full+').length;

    const byElm = { Fire: 0, Nature: 0, Ice: 0, Dark: 0, Holy: 0 };
    MY_ROSTER_DATA.forEach(r => { if (byElm[r.element] !== undefined) byElm[r.element]++; });

    document.getElementById('rosterSummaryStats').innerHTML = `
        <div class="roster-stat-card">
            <div class="roster-stat-label">ฮีโร่ในคลังทั้งหมด (แท็บ Heroes)</div>
            <div class="roster-stat-val" style="color:#f1c40f;">${total} ตัว</div>
        </div>
        <div class="roster-stat-card">
            <div class="roster-stat-label">พลังรวมทั้งคลัง (Total Now Power)</div>
            <div class="roster-stat-val">${totalPower.toLocaleString()}</div>
        </div>
        <div class="roster-stat-card">
            <div class="roster-stat-label">ระดับ Perfect & Full+ (พร้อมรบสูงสุด)</div>
            <div class="roster-stat-val" style="color:#4ade80;">${perfectFullPlus} ตัว</div>
        </div>
        <div class="roster-stat-card">
            <div class="roster-stat-label">อัปถึง Evo 4 (Mana Regen +5%)</div>
            <div class="roster-stat-val" style="color:#fb923c;">${evo4Count} ตัว</div>
        </div>
        <div class="roster-stat-card">
            <div class="roster-stat-label">ทำ Limit Break (Lv.85)</div>
            <div class="roster-stat-val" style="color:#f87171;">${lb85Count} ตัว</div>
        </div>
        <div class="roster-stat-card">
            <div class="roster-stat-label">สัดส่วน 5 ธาตุในคลัง</div>
            <div style="font-size:0.8rem; font-weight:700; margin-top:6px; display:flex; gap:8px; flex-wrap:wrap;">
                <span style="color:var(--fire)">🔥${byElm.Fire}</span>
                <span style="color:var(--nature)">🌿${byElm.Nature}</span>
                <span style="color:var(--ice)">❄️${byElm.Ice}</span>
                <span style="color:var(--dark)">🌑${byElm.Dark}</span>
                <span style="color:var(--holy)">✨${byElm.Holy}</span>
            </div>
        </div>
    `;
}

function renderMyRoster() {
    const filtered = MY_ROSTER_DATA.filter(r => {
        if (rosterElmFilter !== 'all' && r.element !== rosterElmFilter) return false;
        if (rosterStatusFilter !== 'all' && (r.status || '') !== rosterStatusFilter) return false;
        if (rosterEvoFilter !== 'all' && r.evolve !== parseInt(rosterEvoFilter)) return false;
        if (rosterLbFilter === '85' && String(r.level) !== '85') return false;
        if (rosterLbFilter === '80' && String(r.level) !== '80') return false;
        if (rosterLbFilter === 'under80' && (parseInt(r.level) >= 80 || !r.level)) return false;
        if (rosterClassFilter !== 'all' && (r.heroClass || '').toLowerCase() !== rosterClassFilter.toLowerCase()) return false;

        if (rosterSearchQuery) {
            const q = rosterSearchQuery.toLowerCase();
            const base = lookupBaseHero(r);
            const inId = (r.id || '').toLowerCase().includes(q);
            const inName = (r.name || '').toLowerCase().includes(q);
            const inClass = (r.heroClass || '').toLowerCase().includes(q);
            const inSkill = base && (base.special_description || []).some(line => line.toLowerCase().includes(q));
            if (!inId && !inName && !inClass && !inSkill) return false;
        }
        return true;
    });

    filtered.sort((a, b) => {
        if (rosterSortMode === 'power-desc') return (b.nowPower || 0) - (a.nowPower || 0);
        if (rosterSortMode === 'evo-desc') return (b.evolve || 0) - (a.evolve || 0) || (b.nowPower || 0) - (a.nowPower || 0);
        if (rosterSortMode === 'id-asc') return (parseInt(a.no) || 999) - (parseInt(b.no) || 999);
        if (rosterSortMode === 'name-asc') return (a.name || '').localeCompare(b.name || '');
        return 0;
    });

    document.getElementById('rosterCounter').textContent = `แสดง ${filtered.length} / ${MY_ROSTER_DATA.length} ตัวในคลัง`;

    if (rosterViewMode === 'cards') {
        const container = document.getElementById('rosterCardsContainer');
        if (filtered.length === 0) {
            container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:var(--text-muted);">ไม่พบฮีโร่ในคลังที่ตรงกับตัวกรอง</div>`;
            return;
        }
        container.innerHTML = filtered.map(r => {
            const base = lookupBaseHero(r);
            const elmMeta = ELEMENT_META[r.element] || ELEMENT_META.Fire;
            const elemClass = (r.element || 'fire').toLowerCase() + '-card';

            let thumbFile = null;
            if (base) {
                thumbFile = (r.isSoulSwap && base.ss_thumb) ? base.ss_thumb : base.thumb;
            }
            const thumbHtml = thumbFile
                ? `<img src="thumbs/${thumbFile}" alt="${r.name}" class="card-thumb" loading="lazy">`
                : `<div class="card-thumb-placeholder">${elmMeta.emoji}</div>`;

            const ssTag = r.isSoulSwap
                ? `<div class="card-ss-badge">⚡ Soul Swap</div>`
                : '';

            const rolesHtml = (base && base.roles && base.roles.length > 0)
                ? `<div class="role-tags-wrap">${base.roles.map(role => `<span class="role-tag">${role}</span>`).join('')}</div>`
                : '';

            return `
                <div class="myth-card ${elemClass}" onclick="openRosterInstanceModal('${r.id}')">
                    <div class="card-top">
                        ${thumbHtml}
                        <div class="card-elm-badge">${elmMeta.emoji}</div>
                        ${ssTag}
                        <div class="card-top-right-badge">${r.id}</div>
                        <div class="card-speed-badge ${getSpeedClass(r.speed)}">${r.speed || 'Average'}</div>
                    </div>
                    <div class="card-body">
                        <div class="card-name">${r.name}</div>
                        <div class="card-title">🛡️ ${r.heroClass || '—'} • Lv.${r.level || '—'}</div>
                        <div class="roster-badge-strip">
                            <span class="r-pill r-pill-now">⚡ ${r.nowPower}</span>
                            <span class="r-pill ${r.evolve === 4 ? 'r-pill-evo4' : 'r-pill-evo'}">Evo ${r.evolve}</span>
                            <span class="r-pill" style="background:rgba(59,130,246,0.15); color:#93c5fd;">+${r.talent}</span>
                            ${String(r.level) === '85' ? '<span class="r-pill r-pill-lv85">LB 85</span>' : ''}
                            ${r.status ? `<span class="r-pill r-pill-status">${r.status}</span>` : ''}
                        </div>
                        ${rolesHtml}
                    </div>
                </div>
            `;
        }).join('');
    } else {
        const tableWrap = document.getElementById('rosterTableContainer');
        tableWrap.innerHTML = `
            <table class="roster-table">
                <thead>
                    <tr>
                        <th>No</th>
                        <th>ID</th>
                        <th>ธาตุ</th>
                        <th>ชื่อในคลัง (Name)</th>
                        <th>พลังปัจจุบัน (Now)</th>
                        <th>Speed</th>
                        <th>คลาส (10 คลาสย่อย)</th>
                        <th>Level</th>
                        <th>Talent</th>
                        <th>Evolve</th>
                        <th>Status</th>
                        <th>จัดการ</th>
                    </tr>
                </thead>
                <tbody>
                    ${filtered.map(r => {
                        const elmMeta = ELEMENT_META[r.element] || ELEMENT_META.Fire;
                        return `
                            <tr onclick="openRosterInstanceModal('${r.id}')">
                                <td>${r.no}</td>
                                <td><b>${r.id}</b></td>
                                <td style="color:${elmMeta.color}; font-weight:700;">${elmMeta.emoji} ${r.element}</td>
                                <td><b>${r.name}</b> ${r.isSoulSwap ? '<span class="r-pill r-pill-evo4">SS</span>' : ''}</td>
                                <td><span class="r-pill r-pill-now" style="font-size:0.8rem;">⚡ ${r.nowPower}</span></td>
                                <td>${r.speed}</td>
                                <td>${r.heroClass}</td>
                                <td>${String(r.level) === '85' ? '<span class="r-pill r-pill-lv85">Lv.85 (LB)</span>' : 'Lv.' + (r.level || '—')}</td>
                                <td>+${r.talent}</td>
                                <td><span class="r-pill ${r.evolve === 4 ? 'r-pill-evo4' : 'r-pill-evo'}">Evo ${r.evolve}</span></td>
                                <td><span class="r-pill r-pill-status">${r.status || '—'}</span></td>
                                <td>
                                    <button class="filter-btn" style="padding:3px 8px; font-size:0.74rem;" onclick="event.stopPropagation(); jumpToTitanWithHero('${r.id}')">🐉 จัดตีไททัน</button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }
}

// =========================================================================
// TAB 3: TITAN COMMAND CENTER (SPECIAL TITANS DB, GENERAL MODE & 3 TEAMS)
// =========================================================================
const SPECIAL_TITANS_STORAGE_KEY = 'mythwars_special_titans_v1';
const TITAN_BUILDER_STORAGE_KEY = 'mythwars_titan_builder_v2';

let specialTitansList = [];
let titanBuilderState = {
    selectedTitanId: 'general', // 'general' | special titan id
    generalElement: 'Fire',     // 'Fire' | 'Nature' | 'Ice' | 'Dark' | 'Holy'
    generalReflect: 'none',     // default: 'none' (ไม่สะท้อน)
    activeTeamIdx: 0,           // 0 = Team 1, 1 = Team 2, 2 = Team 3 (HP < 50%)
    teamsByTarget: {}           // targetKey -> { teams: [[5],[5],[5]], meta: [{name,note},{name,note},{name,note}] }
};

function loadSpecialTitansData() {
    const defaults = (typeof DEFAULT_SPECIAL_TITANS !== 'undefined' && Array.isArray(DEFAULT_SPECIAL_TITANS))
        ? DEFAULT_SPECIAL_TITANS.map(t => ({ ...t, reflectElement: t.reflectElement || 'none' }))
        : [];
    try {
        const raw = localStorage.getItem(SPECIAL_TITANS_STORAGE_KEY);
        if (!raw) {
            specialTitansList = defaults;
            return;
        }
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            const savedIds = new Set(parsed.map(t => t.id));
            const deletedIds = new Set(JSON.parse(localStorage.getItem(SPECIAL_TITANS_STORAGE_KEY + '_deleted') || '[]'));
            const defMap = new Map(defaults.map(d => [d.id, d]));
            const merged = parsed.map(t => {
                const def = defMap.get(t.id);
                return {
                    ...t,
                    reflectElement: t.reflectElement || 'none',
                    referenceTeams: Array.isArray(t.referenceTeams) && t.referenceTeams.length
                        ? t.referenceTeams
                        : (def && Array.isArray(def.referenceTeams) ? def.referenceTeams : [])
                };
            });
            defaults.forEach(def => {
                if (!savedIds.has(def.id) && !deletedIds.has(def.id)) {
                    merged.push(def);
                }
            });
            specialTitansList = merged;
            return;
        }
    } catch (e) {}
    specialTitansList = defaults;
}

function saveSpecialTitansData() {
    try {
        localStorage.setItem(SPECIAL_TITANS_STORAGE_KEY, JSON.stringify(specialTitansList));
    } catch (e) {
        alert('พื้นที่จัดเก็บในเบราว์เซอร์เต็ม กรุณาลดขนาดรูปภาพหรือใช้ Path รูปแทนครับ');
    }
    const pill = document.getElementById('navCountTitans');
    if (pill) pill.textContent = specialTitansList.length;
}

function findRosterIdByName(nameQuery, preferHighest = true) {
    const q = normalizeSearchStr(nameQuery);
    const matches = MY_ROSTER_DATA.filter(r =>
        normalizeSearchStr(r.name) === q || normalizeSearchStr(r.baseName) === q
    );
    if (!matches.length) return null;
    matches.sort((a, b) => preferHighest ? ((b.nowPower || 0) - (a.nowPower || 0)) : ((a.nowPower || 0) - (b.nowPower || 0)));
    return matches[0].id;
}

function buildDefaultTeamsForTarget(targetKey) {
    const emptyEntry = () => ({
        teams: [
            [null, null, null, null, null],
            [null, null, null, null, null],
            [null, null, null, null, null]
        ],
        meta: [
            { name: 'ทีม 1', note: '', bestScore: 0 },
            { name: 'ทีม 2', note: '', bestScore: 0 },
            { name: 'ทีม 3', note: '', bestScore: 0 }
        ],
        savedHighScores: [],
        customRefTeams: []
    });
    const entry = emptyEntry();

    if (targetKey === 'special:behemoth-14') {
        const t1 = [
            findRosterIdByName('Nomi no Sukune'),
            findRosterIdByName('Trajan'),
            findRosterIdByName('Odysseus(1)') || findRosterIdByName('Odysseus'),
            findRosterIdByName('Takemikazuchi'),
            findRosterIdByName('Carga')
        ];
        const t3 = [
            findRosterIdByName('Nomi no Sukune'),
            findRosterIdByName('Trajan'),
            findRosterIdByName('Odysseus(1)') || findRosterIdByName('Odysseus'),
            findRosterIdByName('Takemikazuchi'),
            findRosterIdByName('Apsu')
        ];
        if (t1.some(Boolean)) {
            entry.teams[0] = t1;
            entry.meta[0].note = '0 Debuff • เปิดขวดใหญ่ใส่ Nomi ➔ Trajan ➔ Takemikazuchi ➔ Odysseus ➔ Carga';
        }
        if (t3.some(Boolean)) {
            entry.teams[2] = t3;
            entry.meta[2].note = 'เมื่อเลือดไททัน < 50% ดึงแกนทีม 1 มาใช้ซ้ำ + ใส่ Apsu ยิง 640% สปีด Fast!';
        }
    } else if (targetKey === 'special:nightmare-14') {
        const t1 = [
            findRosterIdByName('Tyrisia'),
            findRosterIdByName('Lúmëa'),
            findRosterIdByName('Xolotl'),
            findRosterIdByName('Nomi no Sukune'),
            findRosterIdByName('Corry (1)') || findRosterIdByName('Corry')
        ];
        if (t1.some(Boolean)) {
            entry.teams[0] = t1;
            entry.meta[0].bestScore = 859331;
            entry.meta[0].note = 'เน้นฝูงมินเนี่ยน Xolotl + Cursed Demon ของ Corry (+500% Atk) ร่วมกับลดเกราะ -60% จาก Tyrisia';
            entry.savedHighScores.push({
                id: 'seed-nightmare-1',
                name: 'ทีมฝูงหมาป่า + ลดเกราะหนัก',
                score: 859331,
                heroes: [...t1],
                note: entry.meta[0].note,
                savedAt: '2026-10'
            });
        }
    }
    return entry;
}

function getTitanTargetStorageKey() {
    if (titanBuilderState.selectedTitanId !== 'general') {
        return `special:${titanBuilderState.selectedTitanId}`;
    }
    return `general:${titanBuilderState.generalElement}`;
}

function ensureTitanTargetTeams() {
    const key = getTitanTargetStorageKey();
    if (!titanBuilderState.teamsByTarget[key]) {
        titanBuilderState.teamsByTarget[key] = buildDefaultTeamsForTarget(key);
    }
    return titanBuilderState.teamsByTarget[key];
}

function saveTitanBuilderState() {
    try {
        localStorage.setItem(TITAN_BUILDER_STORAGE_KEY, JSON.stringify(titanBuilderState));
    } catch (e) {}
}

function loadTitanBuilderState() {
    try {
        const raw = localStorage.getItem(TITAN_BUILDER_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;
        if (parsed.selectedTitanId) titanBuilderState.selectedTitanId = parsed.selectedTitanId;
        if (ELEMENT_META[parsed.generalElement]) titanBuilderState.generalElement = parsed.generalElement;
        titanBuilderState.generalReflect = parsed.generalReflect || 'none';
        if ([0, 1, 2].includes(parsed.activeTeamIdx)) titanBuilderState.activeTeamIdx = parsed.activeTeamIdx;
        if (parsed.teamsByTarget && typeof parsed.teamsByTarget === 'object') {
            Object.keys(parsed.teamsByTarget).forEach(k => {
                const src = parsed.teamsByTarget[k];
                if (!src || !Array.isArray(src.teams)) return;
                const cleanTeams = [0, 1, 2].map(i => {
                    const arr = Array.isArray(src.teams[i]) ? src.teams[i].slice(0, 5) : [];
                    while (arr.length < 5) arr.push(null);
                    return arr.map(id => (id && MY_ROSTER_DATA.some(r => r.id === id)) ? id : null);
                });
                const defMeta = buildDefaultTeamsForTarget(k).meta;
                const cleanMeta = [0, 1, 2].map(i => ({
                    name: (['ทีม 1 (ไม้หลักชุดแรก)','ทีม 2 (ไม้หลักชุดสอง — ไม่ซ้ำทีม 1)','ทีม 3 (เลือดไททัน < 50% — ซ้ำทีม 1 & 2 ได้)'].includes(src.meta?.[i]?.name) ? defMeta[i].name : String(src.meta?.[i]?.name || defMeta[i].name)),
                    note: String(src.meta?.[i]?.note || ''),
                    bestScore: Math.max(0, parseInt(src.meta?.[i]?.bestScore, 10) || 0)
                }));
                const cleanScores = Array.isArray(src.savedHighScores) ? src.savedHighScores : [];
                const cleanRefs = Array.isArray(src.customRefTeams) ? src.customRefTeams : [];
                titanBuilderState.teamsByTarget[k] = {
                    teams: cleanTeams,
                    meta: cleanMeta,
                    savedHighScores: cleanScores,
                    customRefTeams: cleanRefs
                };
            });
        }
    } catch (e) {}
    if (titanBuilderState.selectedTitanId !== 'general' && !specialTitansList.some(t => t.id === titanBuilderState.selectedTitanId)) {
        titanBuilderState.selectedTitanId = 'general';
    }
}

function getActiveTitanConfig() {
    if (titanBuilderState.selectedTitanId !== 'general') {
        const found = specialTitansList.find(t => t.id === titanBuilderState.selectedTitanId);
        if (found) {
            return {
                isSpecial: true,
                id: found.id,
                is14Star: Boolean(found.is14Star),
                stars: found.is14Star ? 14 : (found.stars || null),
                isRare: Boolean(found.isRare),
                name: found.name || `ไททันพิเศษ (${found.element})`,
                element: found.element || 'Fire',
                reflectElement: found.reflectElement || 'none',
                image: found.image || '',
                skillName: found.skillName || '',
                skillDesc: found.skillDesc || '',
                tacticalHint: found.tacticalHint || '',
                mechanicRule: found.mechanicRule || 'standard'
            };
        }
    }
    return {
        isSpecial: false,
        id: 'general',
        is14Star: false,
        stars: null,
        isRare: false,
        name: `ไททันทั่วไป • ธาตุ ${titanBuilderState.generalElement}`,
        element: titanBuilderState.generalElement || 'Fire',
        reflectElement: titanBuilderState.generalReflect || 'none',
        image: '',
        skillName: '',
        skillDesc: '',
        tacticalHint: '',
        mechanicRule: 'standard'
    };
}

function inspectHeroTitanTraits(r) {
    const base = lookupBaseHero(r);
    const lines = base
        ? ((r.isSoulSwap && base.ss_description && base.ss_description.length)
            ? base.ss_description
            : (base.base_description && base.base_description.length ? base.base_description : (base.special_description || [])))
        : [];
    const txt = lines.join(' ').toLowerCase();

    const debuffPatterns = [
        'target gets -', 'enemies get -', 'target get -', 'defense reduced', 'attack reduced',
        'reduces the defense', 'reduce the defense', 'lose 30% defense',
        'burning damage', 'bleeding damage', 'poison', 'cannot gain mana', "can't gain mana",
        'reduced mana regeneration', 'mana regeneration reduced', 'mana regen speed reduced',
        'silenced', 'mindless attack', 'fragile', 'sunder', 'plunder', 'torment', 'confusion',
        'cannot be healed', 'less healing', 'reduced healing', 'demon', 'devil', 'lures the target',
        'inflict holy damage on the target', '180 total damage over', 'each turn the target receives'
    ];
    const hasEnemyDot = /(?:target|enemies)[^.]*receive[s]?\s+(?:an additional\s+)?\d+[^.]*damage over/.test(txt) ||
                        /receive[s]?\s+\d+\s+damage per turn/.test(txt);
    const appliesDebuff = hasEnemyDot || debuffPatterns.some(p => txt.includes(p));

    const hasSkillDmgBuff = /skill damage|special skill damage/.test(txt);
    const hasAdjacentSkillDmg = /nearby allies gain \d+% increased special skill damage/.test(txt);
    const hasSkillCrit = /skill crit/.test(txt);
    const hasSumoPower = /sumo power/.test(txt);
    const hasOverheal = /boosts health|\btemporary hp\b/.test(txt) && !/regenerated that exceeds/.test(txt);
    const hasMinion = /minion|demon|devil/.test(txt) || normalizeSearchStr(r.name) === 'xolotl';
    const hasLowHpExec = /less than 60% health|under 50% health|less than 50%/.test(txt);
    const givesBuffs = hasSkillDmgBuff || hasSkillCrit || hasOverheal || hasSumoPower ||
        /all allies get \+|all allies gain|caster and nearby allies get \+|caster and nearby allies gain|regenerate \d+|element awaken|elemental awaken|sumo power/.test(txt);

    return { appliesDebuff, hasSkillDmgBuff, hasAdjacentSkillDmg, hasSkillCrit, hasSumoPower, hasOverheal, hasMinion, hasLowHpExec, givesBuffs };
}

function findTitanHeroLockConflict(rosterId, targetTeamIdx = titanBuilderState.activeTeamIdx, ignoreSlotIdx = -1) {
    const bundle = ensureTitanTargetTeams();
    const curTeam = bundle.teams[targetTeamIdx] || [];
    const existingSlot = curTeam.indexOf(rosterId);
    if (existingSlot !== -1 && existingSlot !== ignoreSlotIdx) {
        return { locked: true, sameTeam: true, otherTeamIdx: targetTeamIdx, reusedFrom: [] };
    }
    // No cross-team restriction: only note which other teams already use this hero
    const reusedFrom = [];
    [0, 1, 2].forEach(i => {
        if (i !== targetTeamIdx && (bundle.teams[i] || []).includes(rosterId)) reusedFrom.push(i + 1);
    });
    return { locked: false, sameTeam: false, otherTeamIdx: -1, reusedFrom };
}

function initTitanCommandCenter() {
    loadSpecialTitansData();
    loadTitanBuilderState();
    const pill = document.getElementById('navCountTitans');
    if (pill) pill.textContent = specialTitansList.length;

    const cfg = getActiveTitanConfig();
    const counterElm = ELEMENT_META[cfg.element]?.counterBy || 'all';
    const pickerElm = document.getElementById('titanPickerElmFilter');
    if (pickerElm) {
        pickerElm.value = cfg.mechanicRule === 'debuff_counter' ? 'all' : counterElm;
    }
    renderTitanCommandCenter();
}

function jumpToTitanWithHero(rosterId) {
    const navBtn = document.getElementById('navTabBtnTitan');
    switchMainTab('tab-titan', navBtn);
    const r = MY_ROSTER_DATA.find(x => x.id === rosterId);
    if (r) {
        const searchEl = document.getElementById('titanPickerSearch');
        const elmEl = document.getElementById('titanPickerElmFilter');
        if (elmEl) elmEl.value = 'all';
        if (searchEl) searchEl.value = r.name;
        syncSearchClearButtons();
        renderTitanRosterPicker();
    }
}

function selectSpecialOrGeneralTitan(id) {
    titanBuilderState.selectedTitanId = id;
    refDraftState.loadedTargetKey = null;
    const cfg = getActiveTitanConfig();
    const counterElm = ELEMENT_META[cfg.element]?.counterBy || 'all';
    const pickerElm = document.getElementById('titanPickerElmFilter');
    if (pickerElm) {
        pickerElm.value = cfg.mechanicRule === 'debuff_counter' ? 'all' : counterElm;
    }
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function onTitanDropdownSelect(val) {
    selectSpecialOrGeneralTitan(val);
}

function setGeneralTitanElement(elm) {
    titanBuilderState.selectedTitanId = 'general';
    titanBuilderState.generalElement = elm;
    const pickerElm = document.getElementById('titanPickerElmFilter');
    if (pickerElm) pickerElm.value = ELEMENT_META[elm]?.counterBy || 'all';
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function setGeneralTitanReflect(refElm) {
    titanBuilderState.selectedTitanId = 'general';
    titanBuilderState.generalReflect = refElm || 'none';
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function renderTitanCommandCenter() {
    const cfg = getActiveTitanConfig();
    const elmMeta = ELEMENT_META[cfg.element] || ELEMENT_META.Fire;
    const counterElm = elmMeta.counterBy;
    const counterMeta = ELEMENT_META[counterElm] || ELEMENT_META.Ice;

    // 1. Sync Quick Dropdown
    const dd = document.getElementById('titanQuickSelectDropdown');
    if (dd) {
        dd.innerHTML = [
            `<option value="general" ${!cfg.isSpecial ? 'selected' : ''}>⚔️ ไททันทั่วไป / ตามธาตุ (ไม่เลือกตัวพิเศษ)</option>`,
            ...specialTitansList.map(t => {
                const em = ELEMENT_META[t.element] || ELEMENT_META.Fire;
                const starTxt = t.is14Star ? '14★ ' : '';
                const refTxt = (t.reflectElement && t.reflectElement !== 'none') ? ` • สะท้อน ${t.reflectElement}` : '';
                const label = t.name ? `${em.emoji} ${starTxt}${t.name}${refTxt}` : `${em.emoji} ไททันพิเศษ (${t.element}${refTxt})`;
                return `<option value="${t.id}" ${cfg.id === t.id ? 'selected' : ''}>${escapeHtmlText(label)}</option>`;
            })
        ].join('');
    }

    // 2. Render Selector Cards Strip
    const strip = document.getElementById('specialTitanCardsStrip');
    if (strip) {
        const generalCard = `
            <div class="titan-pick-card ${!cfg.isSpecial ? 'active' : ''}" onclick="selectSpecialOrGeneralTitan('general')">
                <div class="titan-pick-icon">${ELEMENT_META[titanBuilderState.generalElement]?.emoji || '⚔️'}</div>
                <div style="min-width:0; flex:1;">
                    <div style="font-weight:800; font-size:0.84rem; color:#fff;">ไททันทั่วไป / ตามธาตุ</div>
                    <div style="font-size:0.71rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ธาตุ ${titanBuilderState.generalElement} • ${titanBuilderState.generalReflect === 'none' ? 'ไม่สะท้อน' : `สะท้อน ${titanBuilderState.generalReflect}`}
                    </div>
                </div>
            </div>
        `;
        const specialCards = specialTitansList.map(t => {
            const em = ELEMENT_META[t.element] || ELEMENT_META.Fire;
            const activeCls = (cfg.isSpecial && cfg.id === t.id) ? 'active' : '';
            const thumbHtml = t.image
                ? `<img src="${escapeHtmlText(t.image)}" class="titan-pick-thumb" style="border-color:${em.color};" onerror="this.style.display='none'">`
                : `<div class="titan-pick-icon" style="border-color:${em.color};">${em.emoji}</div>`;
            const displayTitle = t.name || `ไททันพิเศษ (${t.element})`;
            const subLine = [
                t.is14Star ? '14★' : '',
                t.skillName || t.element,
                (t.reflectElement && t.reflectElement !== 'none') ? `🪞${t.reflectElement}` : ''
            ].filter(Boolean).join(' • ');
            return `
                <div class="titan-pick-card ${activeCls}" onclick="selectSpecialOrGeneralTitan('${t.id}')">
                    ${thumbHtml}
                    <div style="min-width:0; flex:1;">
                        <div style="font-weight:800; font-size:0.84rem; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                            ${em.emoji} ${escapeHtmlText(displayTitle)}
                        </div>
                        <div style="font-size:0.7rem; color:#fde047; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                            ${escapeHtmlText(subLine)}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        strip.innerHTML = generalCard + specialCards;
    }

    // 3. Render Active Titan Profile OR General Titan Controls
    const profileBox = document.getElementById('activeTitanProfileContainer');
    if (profileBox) {
        if (!cfg.isSpecial) {
            const elmBtns = ['Fire', 'Nature', 'Ice', 'Dark', 'Holy'].map(elm => {
                const em = ELEMENT_META[elm];
                const isAct = cfg.element === elm;
                return `<button type="button" class="filter-btn ${isAct ? 'active' : ''}" onclick="setGeneralTitanElement('${elm}')">${em.emoji} ${elm}</button>`;
            }).join('');

            const refOptions = [
                { val: 'none', label: '🛡️ ไม่สะท้อน (ค่าดีฟอลต์)' },
                { val: 'Fire', label: '🪞🔥 สะท้อนแดง (Fire)' },
                { val: 'Nature', label: '🪞🌿 สะท้อนเขียว (Nature)' },
                { val: 'Ice', label: '🪞❄️ สะท้อนฟ้า (Ice)' },
                { val: 'Dark', label: '🪞🌑 สะท้อนม่วง (Dark)' },
                { val: 'Holy', label: '🪞✨ สะท้อนเหลือง (Holy)' }
            ].map(opt => {
                const isAct = cfg.reflectElement === opt.val;
                return `<button type="button" class="filter-btn ${isAct ? 'active' : ''}" style="${isAct && opt.val !== 'none' ? 'background:#dc2626;border-color:#f87171;' : ''}" onclick="setGeneralTitanReflect('${opt.val}')">${opt.label}</button>`;
            }).join('');

            profileBox.innerHTML = `
                <div class="titan-profile-card" style="grid-template-columns: 190px 1fr; border-color:${elmMeta.color}66;">
                    <div class="titan-portrait-box" style="height:145px; border-color:${elmMeta.color}; background:radial-gradient(circle, ${elmMeta.color}33 0%, #090c12 80%); flex-direction:column; gap:6px;">
                        <div style="font-size:3.2rem;">${elmMeta.emoji}</div>
                        <div style="font-weight:800; font-size:0.9rem; color:${elmMeta.color};">ไททันธาตุ ${cfg.element}</div>
                    </div>
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div style="font-size:1.12rem; font-weight:800; color:#fff;">
                                ⚔️ โหมดไททันทั่วไป (ต่ำกว่า 14★ / ไม่ระบุชื่อเฉพาะ)
                            </div>
                            <span class="r-pill r-pill-status">ชนะทางด้วยธาตุ ${counterMeta.emoji} ${counterElm} (×2 ดาเมจเพชร)</span>
                        </div>
                        <div style="margin-top:10px;">
                            <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:6px; font-weight:700;">1) เลือกธาตุของไททัน:</div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">${elmBtns}</div>
                        </div>
                        <div style="margin-top:10px;">
                            <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:6px; font-weight:700;">2) สะท้อนธาตุสีใด (ดีฟอลต์ = ไม่สะท้อน):</div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">${refOptions}</div>
                        </div>
                    </div>
                </div>
            `;
        } else {
            const refMeta = cfg.reflectElement !== 'none' ? ELEMENT_META[cfg.reflectElement] : null;
            const starsBadge = cfg.is14Star
                ? `<span class="r-pill r-pill-now">⭐ 14 ดาว (14★)</span>`
                : `<span class="r-pill" style="background:rgba(255,255,255,0.08); color:#cbd5e1;">ไททันพิเศษ</span>`;
            const reflectBadge = refMeta
                ? `<span class="r-pill r-pill-lv85">🪞 สะท้อนธาตุ ${refMeta.emoji} ${cfg.reflectElement}</span>`
                : `<span class="r-pill r-pill-status">🛡️ ไม่สะท้อนธาตุ</span>`;

            profileBox.innerHTML = `
                <div class="titan-profile-card" style="border-color:${elmMeta.color}88;">
                    <div class="titan-portrait-box" style="border-color:${elmMeta.color};">
                        ${cfg.image
                            ? `<img src="${escapeHtmlText(cfg.image)}" alt="${escapeHtmlText(cfg.name)}" class="titan-portrait-img">`
                            : `<div style="font-size:3.5rem;">${elmMeta.emoji}</div>`}
                    </div>
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                            <div>
                                <div style="font-family:'Cinzel',serif; font-size:1.35rem; font-weight:900; color:#fff; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                    <span>${elmMeta.emoji} ${escapeHtmlText(cfg.name)}</span>
                                    ${starsBadge}
                                    ${cfg.isRare ? '<span class="r-pill r-pill-evo4">💎 RARE</span>' : ''}
                                </div>
                                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                                    <span class="r-pill" style="background:${elmMeta.color}22; border:1px solid ${elmMeta.color}; color:${elmMeta.color};">
                                        ธาตุ: ${elmMeta.emoji} ${cfg.element} (แพ้ทาง ${counterMeta.emoji} ${counterElm})
                                    </span>
                                    ${reflectBadge}
                                </div>
                            </div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <button type="button" class="filter-btn" onclick="openTitanFormModal('${cfg.id}')">✏️ แก้ไขไททันนี้</button>
                                <button type="button" class="filter-btn" style="border-color:#60a5fa; color:#93c5fd;" onclick="openTitanFormModal('${cfg.id}', true)">🖼️ เปลี่ยนรูป</button>
                                <button type="button" class="filter-btn" style="border-color:#ef4444; color:#fca5a5;" onclick="quickDeleteSpecialTitan('${cfg.id}')">🗑️ ลบ</button>
                            </div>
                        </div>

                        <div class="titan-skill-callout">
                            <div style="font-weight:800; color:#f1c40f; font-size:0.92rem; margin-bottom:4px;">
                                ⚡ Special Skill: ${escapeHtmlText(cfg.skillName || 'ไม่ระบุชื่อสกิลพิเศษ')}
                            </div>
                            <div style="font-size:0.83rem; color:#e2e8f0; line-height:1.5;">
                                ${escapeHtmlText(cfg.skillDesc || 'ไม่มีคำอธิบายสกิลพิเศษบันทึกไว้')}
                            </div>
                            ${cfg.tacticalHint ? `
                                <div style="margin-top:8px; padding-top:7px; border-top:1px dashed rgba(255,255,255,0.12); font-size:0.8rem; color:#86efac;">
                                    💡 <b>แนวทางจัดทีม:</b> ${escapeHtmlText(cfg.tacticalHint)}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }
    }

    // 4. Render 3 Titan Team Tabs
    const bundle = ensureTitanTargetTeams();
    const activeIdx = titanBuilderState.activeTeamIdx;
    const tabsBar = document.getElementById('titanTeamTabsBar');
    if (tabsBar) {
        tabsBar.innerHTML = [0, 1, 2].map(idx => {
            const team = bundle.teams[idx];
            const filledCount = team.filter(Boolean).length;
            const pwr = team.reduce((s, id) => {
                const r = MY_ROSTER_DATA.find(x => x.id === id);
                return s + (r ? r.nowPower : 0);
            }, 0);
            const isLowHp = idx === 2;
            const cls = isLowHp ? 'lowhp-tab' : '';
            const icon = isLowHp ? '🩸' : '⚔️';
            const label = bundle.meta[idx]?.name || `ทีม ${idx + 1}`;
            const bestSc = bundle.meta[idx]?.bestScore || 0;
            return `
                <button type="button" class="war-team-tab ${cls} ${idx === activeIdx ? 'active' : ''}" onclick="titanBuilderState.activeTeamIdx=${idx}; saveTitanBuilderState(); renderTitanCommandCenter();">
                    ${icon} ${escapeHtmlText(label)} (${filledCount}/5)${pwr > 0 ? ` • ⚡${pwr}` : ''}${bestSc > 0 ? ` • 🏆${bestSc.toLocaleString()}` : ''}
                </button>
            `;
        }).join('');
    }

    // Show/hide quick copy buttons when Team 3 (HP < 50%) is selected
    const btnCopy1 = document.getElementById('btnCopyTeam1To3');
    const btnCopy2 = document.getElementById('btnCopyTeam2To3');
    if (btnCopy1) btnCopy1.style.display = activeIdx !== 0 ? 'inline-block' : 'none';
    if (btnCopy2) btnCopy2.style.display = activeIdx !== 1 ? 'inline-block' : 'none';

    // Sync Team Meta Inputs
    const curMeta = bundle.meta[activeIdx] || { name: `ทีม ${activeIdx + 1}`, note: '' };
    const badgeEl = document.getElementById('activeTitanTeamBadge');
    if (badgeEl) {
        if (activeIdx === 2) {
            badgeEl.textContent = '🩸 ทีม 3 (หมายเหตุ: ปกติใช้ตอนเลือดไททัน < 50%)';
            badgeEl.className = 'r-pill r-pill-lv85';
        } else {
            badgeEl.textContent = `⚔️ ทีม ${activeIdx + 1}`;
            badgeEl.className = 'r-pill r-pill-now';
        }
    }
    const nameInput = document.getElementById('activeTitanTeamNameInput');
    const noteInput = document.getElementById('activeTitanTeamNoteInput');
    const scoreInput = document.getElementById('activeTitanTeamBestScoreInput');
    if (nameInput && document.activeElement !== nameInput) nameInput.value = curMeta.name;
    if (noteInput && document.activeElement !== noteInput) noteInput.value = curMeta.note || '';
    if (scoreInput && document.activeElement !== scoreInput) {
        scoreInput.value = curMeta.bestScore > 0 ? curMeta.bestScore : '';
    }
    const analyzeLbl = document.getElementById('activeTitanTeamAnalyzeLabel');
    if (analyzeLbl) analyzeLbl.textContent = curMeta.name;

    const promptTitle = document.getElementById('titanPickerPromptTitle');
    if (promptTitle) {
        promptTitle.textContent = `⚔️ กำลังจัด "ทีม ${activeIdx + 1}" — เลือกฮีโร่ซ้ำข้ามทีมได้อิสระ (ทีม 3 ปกติใช้ตอนเลือดไททัน < 50% เป็นแค่หมายเหตุ)`;
    }

    // 5. Render 5 Hero Slots for Active Titan Team
    const activeTeam = bundle.teams[activeIdx];
    const slotsGrid = document.getElementById('myTitanTeamSlotsGrid');
    if (slotsGrid) {
        slotsGrid.innerHTML = activeTeam.map((rosterId, slotIdx) => {
            const r = rosterId ? MY_ROSTER_DATA.find(x => x.id === rosterId) : null;
            if (!r) {
                return `
                    <div class="hero-slot-card" onclick="openHeroPickerModal('titan', ${slotIdx}, ${activeIdx})">
                        <div style="font-size:0.72rem; color:var(--text-muted);">ช่องที่ ${slotIdx + 1}</div>
                        <div style="font-size:1.6rem; margin:10px 0; color:#f1c40f;">➕</div>
                        <div style="font-size:0.74rem; color:var(--text-muted);">คลิกเลือกฮีโร่เข้าทีม ${activeIdx + 1}</div>
                    </div>
                `;
            }
            const base = lookupBaseHero(r);
            const elm = ELEMENT_META[r.element] || ELEMENT_META.Fire;
            const thumbFile = base ? ((r.isSoulSwap && base.ss_thumb) ? base.ss_thumb : base.thumb) : null;
            const traits = inspectHeroTitanTraits(r);
            const conflict = findTitanHeroLockConflict(r.id, activeIdx, slotIdx);

            const warnings = [];
            if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) {
                warnings.push(`<div class="r-pill r-pill-lv85" style="margin-top:3px; font-size:0.62rem;">🪞 โดนสะท้อน ${cfg.reflectElement}!</div>`);
            }
            if (cfg.mechanicRule === 'debuff_counter' && traits.appliesDebuff) {
                warnings.push(`<div class="r-pill r-pill-lv85" style="margin-top:3px; font-size:0.62rem;">🚨 มีดีบัฟ (-80% สกิล!)</div>`);
            }
            if (conflict.reusedFrom.length > 0) {
                warnings.push(`<div class="r-pill r-pill-evo" style="margin-top:3px; font-size:0.62rem;">🔄 ซ้ำทีม ${conflict.reusedFrom.join(', ')}</div>`);
            }
            if (activeIdx === 2 && traits.hasLowHpExec) {
                warnings.push(`<div class="r-pill r-pill-status" style="margin-top:3px; font-size:0.62rem;">🩸 แรงพิเศษ HP ต่ำ!</div>`);
            }

            const hasDanger = (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) ||
                              (cfg.mechanicRule === 'debuff_counter' && traits.appliesDebuff);

            return `
                <div class="hero-slot-card filled" style="${hasDanger ? 'border-color:#ef4444; background:rgba(239,68,68,0.1);' : ''}" onclick="openRosterInstanceModal('${r.id}')">
                    <button type="button" class="slot-remove-btn" onclick="event.stopPropagation(); removeHeroFromActiveTitanTeam(${slotIdx});">×</button>
                    <div style="font-size:0.68rem; color:#93c5fd; font-weight:700;">ช่อง ${slotIdx + 1} • ${r.id}</div>
                    ${thumbFile ? `<img src="thumbs/${thumbFile}" class="slot-thumb">` : `<div style="font-size:2rem; margin:10px 0;">${elm.emoji}</div>`}
                    <div style="font-weight:800; font-size:0.83rem; margin-top:6px; color:#fff;">${elm.emoji} ${escapeHtmlText(r.name)}</div>
                    <div style="font-size:0.75rem; color:#f1c40f; font-weight:700;">⚡ Now: ${r.nowPower}</div>
                    <div style="font-size:0.68rem; color:var(--text-muted);">${r.speed} • Evo ${r.evolve}</div>
                    ${warnings.join('')}
                </div>
            `;
        }).join('');
    }

    renderTitanRosterPicker();
    renderTitanSynergyReport(cfg, bundle);
    renderAllThreeTitanTeamsOverview(bundle);
    renderSavedHighScoreArchive(bundle);
    renderReferenceTeamSection(cfg, bundle);
}

function escapeHtmlText(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function addHeroToActiveTitanTeam(rosterId) {
    const activeIdx = titanBuilderState.activeTeamIdx;
    const conflict = findTitanHeroLockConflict(rosterId, activeIdx);
    if (conflict.locked) {
        const msg = conflict.sameTeam
            ? `ฮีโร่รหัส ${rosterId} อยู่ในทีมนี้อยู่แล้ว`
            : `ฮีโร่รหัส ${rosterId} ถูกใช้ไปแล้วใน "ทีม ${conflict.otherTeamIdx + 1}" (ทีม 1 และทีม 2 ห้ามใช้ตัวรหัสเดียวกันซ้ำ — แต่สามารถนำไปใช้ซ้ำใน "ทีม 3 เลือดไททัน < 50%" ได้ครับ)`;
        alert(msg);
        return;
    }
    const bundle = ensureTitanTargetTeams();
    const team = bundle.teams[activeIdx];
    const emptyIdx = team.findIndex(x => x === null);
    if (emptyIdx === -1) {
        alert('ทีมนี้ครบ 5 ตัวแล้ว กรุณากด × ลบตัวเดิมออกก่อน หรือสลับไปจัดทีมอื่นครับ');
        return;
    }
    team[emptyIdx] = rosterId;
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function removeHeroFromActiveTitanTeam(slotIdx) {
    const bundle = ensureTitanTargetTeams();
    bundle.teams[titanBuilderState.activeTeamIdx][slotIdx] = null;
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function clearActiveTitanTeam() {
    const bundle = ensureTitanTargetTeams();
    bundle.teams[titanBuilderState.activeTeamIdx] = [null, null, null, null, null];
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function copyTitanTeamToTeam3(sourceTeamIdx) {
    const bundle = ensureTitanTargetTeams();
    const src = bundle.teams[sourceTeamIdx];
    if (!src || src.every(x => x === null)) {
        alert(`ทีม ${sourceTeamIdx + 1} ยังไม่มีฮีโร่ให้ดึงมาครับ`);
        return;
    }
    bundle.teams[titanBuilderState.activeTeamIdx] = [...src];
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function buildOptimalSingleTitanTeam(cfg, excludedIdsSet, isLowHpPhase = false) {
    const counterElm = ELEMENT_META[cfg.element]?.counterBy || 'Fire';
    const available = MY_ROSTER_DATA.filter(r => {
        if (excludedIdsSet && excludedIdsSet.has(r.id)) return false;
        if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) return false;
        return true;
    }).sort((a, b) => (b.nowPower || 0) - (a.nowPower || 0));

    if (cfg.mechanicRule === 'debuff_counter') {
        const safePool = available.filter(r => !inspectHeroTitanTraits(r).appliesDebuff);
        const used = new Set();
        const take = (fn) => {
            const f = safePool.find(r => !used.has(r.id) && fn(r, inspectHeroTitanTraits(r), lookupBaseHero(r)));
            if (f) { used.add(f.id); return f.id; }
            return null;
        };
        const slot0 = take((r, tr) => tr.hasSumoPower) || take((r, tr) => tr.hasOverheal) || take((r, tr, b) => b && (b.roles || []).includes('Heal'));
        const slot1 = take((r, tr, b) => (b && (b.roles || []).includes('Heal')) && (tr.hasSkillDmgBuff || tr.hasSkillCrit))
                   || take((r, tr, b) => (b && (b.roles || []).includes('Heal')) && tr.givesBuffs)
                   || take((r, tr) => tr.givesBuffs);
        const slot2 = take((r, tr, b) => (b && (b.roles || []).includes('Atk Up')) && (r.speed || '').toLowerCase().includes('fast'))
                   || take((r, tr, b) => b && (b.roles || []).includes('Atk Up'));
        // Slot 3 (Pos 4) placed between Slot 2 (Pos 3) and Slot 4 (Pos 5) for adjacent Skill Dmg / Mana buffs!
        const slot3 = take((r, tr) => tr.hasAdjacentSkillDmg) || take((r, tr) => tr.hasSkillDmgBuff) || take((r, tr) => tr.givesBuffs);
        let slot4 = null;
        if (isLowHpPhase) {
            slot4 = take((r, tr) => tr.hasLowHpExec);
        }
        if (!slot4) {
            slot4 = take((r, tr) => (r.speed || '').toLowerCase().includes('fast') && tr.givesBuffs)
                 || take((r) => (r.speed || '').toLowerCase().includes('fast'));
        }

        const rawSlots = [slot0, slot1, slot2, slot3, slot4];
        for (let i = 0; i < 5; i++) {
            if (!rawSlots[i]) {
                rawSlots[i] = take(() => true);
            }
        }
        const note = isLowHpPhase
            ? 'โหมด HP < 50% (ไร้ดีบัฟ): เปิด Boost HP ➔ ตัวบัฟสกิล ➔ อัดขวดมานาใส่ตัวปืนใหญ่ปิดท้าย'
            : '0 Debuff 100%: เปิดตัว Boost HP/ฮีลก่อน แล้วเรียงกดบัฟ ช่อง 4 ขนาบดาเมจช่อง 3 & 5 ปั๊มขวดมานารัวสกิล';
        return { slots: rawSlots, note };
    }

    const picked = [];
    const pickWhere = (fn) => {
        const found = available.find(r => !picked.includes(r.id) && fn(r, inspectHeroTitanTraits(r), lookupBaseHero(r)));
        if (found) picked.push(found.id);
    };

    if (cfg.mechanicRule === 'minion_enhancement') {
        pickWhere((r, tr, b) => r.element === counterElm && b && (b.roles || []).includes('EDD'));
        pickWhere((r, tr, b) => b && (b.roles || []).includes('Def Down'));
        pickWhere((r, tr) => tr.hasMinion && r.element === counterElm);
        pickWhere((r, tr) => tr.hasMinion);
        pickWhere((r, tr, b) => b && (b.roles || []).includes('Atk Up'));
        for (const r of available) {
            if (picked.length >= 5) break;
            if (!picked.includes(r.id) && (r.element === counterElm || inspectHeroTitanTraits(r).hasMinion)) picked.push(r.id);
        }
        for (const r of available) {
            if (picked.length >= 5) break;
            if (!picked.includes(r.id)) picked.push(r.id);
        }
        while (picked.length < 5) picked.push(null);
        return {
            slots: picked.slice(0, 5),
            note: 'เน้นเสกมินเนี่ยน/Demon รับโบนัส +500% Atk ควบคู่กับลดเกราะปกติ + ลดเกราะธาตุ + บัฟโจมตี'
        };
    }

    // Standard / First Skill Enhancement
    pickWhere((r, tr, b) => r.element === counterElm && b && (b.roles || []).includes('EDD'));
    pickWhere((r, tr, b) => r.element === counterElm && b && (b.roles || []).includes('Def Down'));
    pickWhere((r, tr, b) => b && (b.roles || []).includes('Atk Up') && r.element === counterElm);
    if (isLowHpPhase) {
        pickWhere((r, tr) => tr.hasLowHpExec && (r.element === counterElm || (r.nowPower || 0) >= 880));
    }
    pickWhere((r, tr, b) => b && (b.roles || []).includes('Def Down'));
    pickWhere((r, tr, b) => b && (b.roles || []).includes('Atk Up'));
    for (const r of available) {
        if (picked.length >= 5) break;
        if (!picked.includes(r.id) && r.element === counterElm) picked.push(r.id);
    }
    for (const r of available) {
        if (picked.length >= 5) break;
        if (!picked.includes(r.id)) picked.push(r.id);
    }
    while (picked.length < 5) picked.push(null);
    const stdNote = cfg.mechanicRule === 'first_skill_enhancement'
        ? `สีชนะทาง (${counterElm}) • ปูบัฟ/ลดเกราะไว้เทิร์นก่อน แล้วเปิดต้นเทิร์นด้วยตัวสกิลแรงสุดรับ +300%`
        : `จัดสีชนะทาง (${counterElm}) เน้นคอมโบ ลดเกราะธาตุ + ลดเกราะปกติ + บัฟโจมตี เพื่อทำดาเมจเพชร ×2`;
    return { slots: picked.slice(0, 5), note: stdNote };
}

function autoSuggestActiveTitanTeam() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    const activeIdx = titanBuilderState.activeTeamIdx;
    const excluded = new Set();
    if (activeIdx === 0) bundle.teams[1].filter(Boolean).forEach(id => excluded.add(id));
    if (activeIdx === 1) bundle.teams[0].filter(Boolean).forEach(id => excluded.add(id));

    const res = buildOptimalSingleTitanTeam(cfg, excluded, activeIdx === 2);
    bundle.teams[activeIdx] = res.slots;
    if (!bundle.meta[activeIdx].note) bundle.meta[activeIdx].note = res.note;
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function autoBuildAllThreeTitanTeamsAndSave() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();

    // 1. Build Team 1 (strongest owned synergy)
    const t1 = buildOptimalSingleTitanTeam(cfg, new Set(), false);
    bundle.teams[0] = t1.slots;
    bundle.meta[0].note = t1.note;

    // 2. Build Team 2 (strictly non-overlapping with Team 1)
    const usedIn1 = new Set(t1.slots.filter(Boolean));
    const t2 = buildOptimalSingleTitanTeam(cfg, usedIn1, false);
    bundle.teams[1] = t2.slots;
    bundle.meta[1].note = `ชุดสำรอง (พยายามเลือกตัวไม่ซ้ำทีม 1) • ${t2.note}`;

    // 3. Build Team 3 (< 50% HP — allowed to reuse best heroes from Team 1 & 2 + low-HP executioners!)
    const t3 = buildOptimalSingleTitanTeam(cfg, new Set(), true);
    bundle.teams[2] = t3.slots;
    bundle.meta[2].note = t3.note;

    saveTitanBuilderState();
    renderTitanCommandCenter();
    alert(`จัดทีมอัตโนมัติจากคลังฮีโร่ของคุณครบทั้ง 3 ทีมสำหรับ "${cfg.name}" และบันทึกเก็บไว้เรียบร้อยแล้วครับ!`);
}

function renderTitanRosterPicker() {
    const elmFilterEl = document.getElementById('titanPickerElmFilter');
    const searchEl = document.getElementById('titanPickerSearch');
    const listWrap = document.getElementById('titanRosterPickerList');
    if (!listWrap || !elmFilterEl || !searchEl) return;

    const cfg = getActiveTitanConfig();
    const activeIdx = titanBuilderState.activeTeamIdx;
    const elmFilter = elmFilterEl.value;
    const q = (searchEl.value || '').trim();

    const list = MY_ROSTER_DATA.filter(r => {
        if (elmFilter !== 'all' && r.element !== elmFilter) return false;
        if (q) {
            const score = Math.max(
                fuzzyScore(q, r.name),
                fuzzyScore(q, r.id),
                fuzzyScore(q, r.heroClass || '')
            );
            if (score === 0) return false;
        }
        return true;
    }).sort((a, b) => {
        if (q) {
            const sa = Math.max(fuzzyScore(q, a.name), fuzzyScore(q, a.id));
            const sb = Math.max(fuzzyScore(q, b.name), fuzzyScore(q, b.id));
            if (sb !== sa) return sb - sa;
        }
        return (b.nowPower || 0) - (a.nowPower || 0);
    });

    listWrap.innerHTML = `
        <table class="roster-table">
            <thead>
                <tr>
                    <th>สถานะทีมไททัน</th>
                    <th>ID</th>
                    <th>ธาตุ</th>
                    <th>ชื่อฮีโร่</th>
                    <th>Now Power</th>
                    <th>Speed</th>
                    <th>ความเหมาะสมกับไททันนี้</th>
                </tr>
            </thead>
            <tbody>
                ${list.map(r => {
                    const conflict = findTitanHeroLockConflict(r.id, activeIdx);
                    const elm = ELEMENT_META[r.element] || ELEMENT_META.Fire;
                    const base = lookupBaseHero(r);
                    const traits = inspectHeroTitanTraits(r);

                    let statusPill = `<span class="r-pill r-pill-status">➕ ว่าง (ใส่ทีม ${activeIdx + 1})</span>`;
                    if (conflict.locked) {
                        statusPill = `<span class="r-pill r-pill-lv85">🔒 ${conflict.sameTeam ? 'อยู่ในทีมนี้แล้ว' : `ลงทีม ${conflict.otherTeamIdx + 1} แล้ว`}</span>`;
                    } else if (conflict.reusedFrom.length > 0) {
                        statusPill = `<span class="r-pill r-pill-evo">🔄 ซ้ำทีม ${conflict.reusedFrom.join(', ')} (HP &lt; 50% ใช้ได้)</span>`;
                    }

                    const fitNotes = [];
                    if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) {
                        fitNotes.push(`<span style="color:#f87171; font-weight:700;">🪞 โดนสะท้อน ${cfg.reflectElement}!</span>`);
                    }
                    if (cfg.mechanicRule === 'debuff_counter') {
                        if (traits.appliesDebuff) fitNotes.push(`<span style="color:#f87171; font-weight:700;">🚨 มีดีบัฟ (-80% สกิล)</span>`);
                        else fitNotes.push(`<span style="color:#4ade80;">✅ ไร้ดีบัฟ</span>`);
                        if (traits.hasSkillDmgBuff) fitNotes.push(`<span style="color:#fde047;">⚡ +Skill Dmg</span>`);
                        if (traits.hasOverheal) fitNotes.push(`<span style="color:#c084fc;">💜 Boost HP</span>`);
                    } else if (cfg.mechanicRule === 'minion_enhancement' && traits.hasMinion) {
                        fitNotes.push(`<span style="color:#4ade80; font-weight:700;">🐾 เสก Minion/Demon (+500%)</span>`);
                    }
                    if (activeIdx === 2 && traits.hasLowHpExec) {
                        fitNotes.push(`<span style="color:#fb7185; font-weight:700;">🩸 แรงพิเศษเมื่อ HP ต่ำ!</span>`);
                    }
                    if (base && base.roles && base.roles.length) {
                        fitNotes.push(`<span style="color:#93c5fd;">${base.roles.join(', ')}</span>`);
                    }

                    return `
                        <tr style="${conflict.locked ? 'opacity:0.45; background:rgba(0,0,0,0.3);' : ''}" onclick="addHeroToActiveTitanTeam('${r.id}')">
                            <td>${statusPill}</td>
                            <td><b>${r.id}</b></td>
                            <td style="color:${elm.color}; font-weight:700;">${elm.emoji} ${r.element}</td>
                            <td><b>${escapeHtmlText(r.name)}</b></td>
                            <td><span class="r-pill r-pill-now">⚡ ${r.nowPower}</span></td>
                            <td>${r.speed}</td>
                            <td style="font-size:0.75rem;">${fitNotes.join(' • ') || '—'}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

function renderTitanSynergyReport(cfg, bundle) {
    const wrap = document.getElementById('titanSynergyReport');
    if (!wrap) return;
    const activeIdx = titanBuilderState.activeTeamIdx;
    const heroes = bundle.teams[activeIdx].map(id => MY_ROSTER_DATA.find(x => x.id === id)).filter(Boolean);
    const totalPower = heroes.reduce((s, r) => s + (r.nowPower || 0), 0);
    const counterElm = ELEMENT_META[cfg.element]?.counterBy || 'Fire';
    const counterCount = heroes.filter(r => r.element === counterElm).length;

    const roles = new Set();
    const debuffers = [];
    const reflectedHeroes = [];
    const minionSummoners = [];
    const buffGivers = [];
    const lowHpFinishers = [];

    heroes.forEach(r => {
        const b = lookupBaseHero(r);
        if (b && b.roles) b.roles.forEach(role => roles.add(role));
        const tr = inspectHeroTitanTraits(r);
        if (tr.appliesDebuff) debuffers.push(r.name);
        if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) reflectedHeroes.push(r.name);
        if (tr.hasMinion) minionSummoners.push(r.name);
        if (tr.givesBuffs) buffGivers.push(r.name);
        if (tr.hasLowHpExec) lowHpFinishers.push(r.name);
    });

    const alerts = [];
    if (reflectedHeroes.length > 0) {
        alerts.push(`🚨 <b>อันตราย! ไททันสะท้อนธาตุ ${cfg.reflectElement}:</b> พบ <b>${reflectedHeroes.join(', ')}</b> ในทีม จะโดนสะท้อนดาเมจกลับ!`);
    }
    if (cfg.mechanicRule === 'debuff_counter' && debuffers.length > 0) {
        alerts.push(`🚨 <b>ผิดกติกา Debuff Counter!</b> พบ <b>${debuffers.join(', ')}</b> มีสกิลแปะดีบัฟใส่ไททัน (โดนหักดาเมจสกิล -80% ต่อดีบัฟ หากครบ 2 อันดาเมจสกิลจะกลายเป็น 0 ทันที!)`);
    }

    let checksHtml = '';
    if (cfg.mechanicRule === 'debuff_counter') {
        const zeroDebuffOk = heroes.length > 0 && debuffers.length === 0;
        const hasOverheal = heroes.some(r => inspectHeroTitanTraits(r).hasOverheal);
        const hasSkillBoost = heroes.some(r => inspectHeroTitanTraits(r).hasSkillDmgBuff || inspectHeroTitanTraits(r).hasSkillCrit);
        checksHtml = `
            <div style="font-size:0.82rem; font-weight:700; margin-bottom:8px; color:#fde047;">เช็กลิสต์เฉพาะทาง: Debuff Counter</div>
            <div class="check-item ${zeroDebuffOk ? 'ok' : 'missing'}"><span>1. ปลอดดีบัฟ 100% (0 Debuff บนไททัน)</span><b>${zeroDebuffOk ? '✅ ผ่าน' : (debuffers.length ? `❌ ติด ${debuffers.length} ตัว` : '⚪ รอจัดทีม')}</b></div>
            <div class="check-item ${buffGivers.length >= 3 ? 'ok' : 'missing'}"><span>2. ตัวแจกบัฟสะสม (+50% ต่อบัฟ)</span><b>${buffGivers.length} ตัว</b></div>
            <div class="check-item ${hasOverheal ? 'ok' : 'missing'}"><span>3. Boost HP / Sumo Power ยืนระยะ</span><b>${hasOverheal ? '✅ มีแล้ว' : '⚪ แนะนำ Nomi'}</b></div>
            <div class="check-item ${hasSkillBoost ? 'ok' : 'missing'}"><span>4. ตัวคูณ +Skill Damage / Skill Crit</span><b>${hasSkillBoost ? '✅ มีแล้ว' : '⚪ แนะนำใส่เพิ่ม'}</b></div>
        `;
    } else if (cfg.mechanicRule === 'minion_enhancement') {
        checksHtml = `
            <div style="font-size:0.82rem; font-weight:700; margin-bottom:8px; color:#fde047;">เช็กลิสต์เฉพาะทาง: Minion Enhancement (+500%)</div>
            <div class="check-item ${minionSummoners.length >= 2 ? 'ok' : 'missing'}"><span>1. ตัวเสก Minion / Cursed Demon</span><b>${minionSummoners.length} ตัว</b></div>
            <div class="check-item ${roles.has('Def Down') ? 'ok' : 'missing'}"><span>2. ลดเกราะปกติ (Normal Def Down)</span><b>${roles.has('Def Down') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
            <div class="check-item ${roles.has('EDD') ? 'ok' : 'missing'}"><span>3. ลดเกราะธาตุ (Elemental Def Down)</span><b>${roles.has('EDD') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
            <div class="check-item ${roles.has('Atk Up') ? 'ok' : 'missing'}"><span>4. บัฟโจมตี (Attack Up)</span><b>${roles.has('Atk Up') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
        `;
    } else {
        checksHtml = `
            <div style="font-size:0.82rem; font-weight:700; margin-bottom:8px;">เช็กลิสต์มาตรฐานทีมตีไททัน:</div>
            <div class="check-item ${counterCount >= 3 ? 'ok' : 'missing'}"><span>1. สีชนะทาง (${ELEMENT_META[counterElm].emoji} ${counterElm}) อย่างน้อย 3 ตัว</span><b>${counterCount}/5 ตัว</b></div>
            <div class="check-item ${roles.has('Atk Up') ? 'ok' : 'missing'}"><span>2. บัฟโจมตี (Attack Up)</span><b>${roles.has('Atk Up') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
            <div class="check-item ${roles.has('Def Down') ? 'ok' : 'missing'}"><span>3. ลดเกราะปกติ (Normal Def Down)</span><b>${roles.has('Def Down') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
            <div class="check-item ${roles.has('EDD') ? 'ok' : 'missing'}"><span>4. ลดเกราะธาตุ (Elemental Def Down)</span><b>${roles.has('EDD') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
            <div class="check-item ${roles.has('Heal') ? 'ok' : 'missing'}"><span>5. ตัวฮีลยืนระยะ (Healer)</span><b>${roles.has('Heal') ? '✅ มีแล้ว' : '⚪ ขาด'}</b></div>
        `;
    }

    const lowHpTip = activeIdx === 2
        ? `<div style="margin-top:10px; padding:9px 11px; border-radius:8px; background:rgba(244,63,94,0.12); border:1px solid rgba(251,113,133,0.45); font-size:0.79rem; color:#fecdd3;">
            🩸 <b>โหมดทีม 3 (เลือดไททัน &lt; 50%):</b> ใช้ตัวเก่งซ้ำจากทีม 1 &amp; 2 ได้เต็มที่! ${lowHpFinishers.length ? `ในทีมมีตัวปิดบัญชีเลือดต่ำแล้ว (<b>${lowHpFinishers.join(', ')}</b>)` : 'หากต้องการดาเมจปิดท้าย แนะนำพิจารณาฮีโร่ที่แรงขึ้นเมื่อเลือดบอสต่ำ เช่น <b>Apsu</b> (ยิง 640% เมื่อ HP &lt; 60%)'}
           </div>`
        : '';

    wrap.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
            <div class="roster-stat-card">
                <div class="roster-stat-label">พลังรวมทีมนี้ (Now Power)</div>
                <div class="roster-stat-val" style="color:#f1c40f;">⚡ ${totalPower.toLocaleString()}</div>
            </div>
            <div class="roster-stat-card">
                <div class="roster-stat-label">ตัวสีชนะทาง (${ELEMENT_META[counterElm].emoji} ${counterElm})</div>
                <div class="roster-stat-val" style="color:#4ade80;">${counterCount} ตัว</div>
            </div>
        </div>
        ${alerts.length ? `<div style="font-size:0.81rem; padding:10px; border-radius:8px; margin-bottom:12px; background:rgba(239,68,68,0.16); border:1px solid #ef4444; color:#fecaca; display:flex; flex-direction:column; gap:5px;">${alerts.join('<br>')}</div>` : ''}
        ${checksHtml}
        ${lowHpTip}
    `;
}

function renderAllThreeTitanTeamsOverview(bundle) {
    const wrap = document.getElementById('allThreeTitanTeamsOverview');
    if (!wrap) return;
    const activeIdx = titanBuilderState.activeTeamIdx;

    wrap.innerHTML = [0, 1, 2].map(idx => {
        const members = bundle.teams[idx].map(id => MY_ROSTER_DATA.find(x => x.id === id)).filter(Boolean);
        const pwr = members.reduce((s, r) => s + (r.nowPower || 0), 0);
        const meta = bundle.meta[idx] || { name: `ทีม ${idx + 1}`, note: '' };
        const isLowHp = idx === 2;
        const borderCol = idx === activeIdx
            ? (isLowHp ? '#fb7185' : '#f1c40f')
            : (isLowHp ? 'rgba(244,63,94,0.38)' : 'var(--border-default)');

        return `
            <div style="background:var(--bg-card); border:1px solid ${borderCol}; border-radius:8px; padding:9px 11px; cursor:pointer;" onclick="titanBuilderState.activeTeamIdx=${idx}; saveTitanBuilderState(); renderTitanCommandCenter();">
                <div style="display:flex; justify-content:space-between; font-weight:700; color:${isLowHp ? '#fda4af' : '#fff'}; gap:6px; flex-wrap:wrap;">
                    <span>${isLowHp ? '🩸' : '⚔️'} ${escapeHtmlText(meta.name)} (${members.length}/5)</span>
                    <span style="color:#f1c40f;">⚡ ${pwr.toLocaleString()}${meta.bestScore > 0 ? ` • 🏆 ${meta.bestScore.toLocaleString()}` : ''}</span>
                </div>
                ${isLowHp ? `<div style="font-size:0.7rem; color:#fb7185; margin-top:2px;">กรณีเลือดไททัน &lt; 50% (อนุญาตใช้ตัวซ้ำทีม 1 &amp; 2)</div>` : ''}
                ${meta.note ? `<div style="color:#93c5fd; font-size:0.72rem; margin-top:3px;">📝 ${escapeHtmlText(meta.note)}</div>` : ''}
                <div style="color:var(--text-muted); font-size:0.75rem; margin-top:4px;">
                    ${members.length > 0 ? members.map(m => `${ELEMENT_META[m.element].emoji}${escapeHtmlText(m.name)}`).join(' • ') : 'ยังไม่ได้จัดตัวละคร'}
                </div>
            </div>
        `;
    }).join('');
}

// --- Proven High-Score Teams Archive (Per Titan Target) ---
function upsertTeamLibraryEntry(bundle, idx, score, myth) {
    const teamIds = bundle.teams[idx];
    if (!Array.isArray(bundle.savedHighScores)) bundle.savedHighScores = [];
    const sig = teamIds.map(x => x || '').join('|');
    const existing = bundle.savedHighScores.find(e => !!e.myth === !!myth && (e.heroes || []).map(x => x || '').join('|') === sig);
    const nowStr = new Date().toISOString().slice(0, 10);
    if (existing) {
        existing.score = Math.max(existing.score || 0, score || 0);
        existing.name = bundle.meta[idx]?.name || existing.name;
        existing.note = bundle.meta[idx]?.note || existing.note;
        existing.savedAt = nowStr;
        return existing;
    }
    const entry = {
        id: 'hs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
        name: bundle.meta[idx]?.name || `ทีม ${idx + 1}`,
        score: score || 0,
        score2: 0,
        myth: !!myth,
        heroes: [...teamIds],
        note: bundle.meta[idx]?.note || '',
        savedAt: nowStr
    };
    bundle.savedHighScores.push(entry);
    return entry;
}

function askMythFlag(cfg) {
    if (cfg.isSpecial) return false;
    return confirm('ไททันนี้เป็น Myth Titan (อีเวนต์รายเดือน) ใช่ไหม?\nตกลง = Myth Titan  |  ยกเลิก = ไททันธรรมดา');
}

function saveActiveTitanTeamToArchive() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    const idx = titanBuilderState.activeTeamIdx;
    const teamIds = bundle.teams[idx];
    if (!teamIds || teamIds.filter(Boolean).length === 0) {
        alert('กรุณาเลือกฮีโร่ลงในทีมก่อนบันทึกเข้าคลังครับ');
        return;
    }
    let score = bundle.meta[idx]?.bestScore || 0;
    if (!score) {
        const raw = prompt('กรอกคะแนนสูงสุดที่ทีมนี้ทำได้ (เช่น 415768):', '');
        if (raw === null) return;
        score = Math.max(0, parseInt(String(raw).replace(/[^0-9]/g, ''), 10) || 0);
        bundle.meta[idx].bestScore = score;
    }
    const myth = askMythFlag(cfg);
    upsertTeamLibraryEntry(bundle, idx, score, myth);
    bundle.savedHighScores.sort((a, b) => (b.score || 0) - (a.score || 0));
    saveTitanBuilderState();
    renderTitanCommandCenter();
}

function saveAllTitanTeamsToLibrary() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    const filled = [0, 1, 2].filter(i => bundle.teams[i].filter(Boolean).length > 0);
    if (!filled.length) {
        alert('ยังไม่มีทีมที่จัดไว้ให้บันทึกครับ');
        return;
    }
    const myth = askMythFlag(cfg);
    filled.forEach(i => upsertTeamLibraryEntry(bundle, i, bundle.meta[i]?.bestScore || 0, myth));
    bundle.savedHighScores.sort((a, b) => (b.score || 0) - (a.score || 0));
    saveTitanBuilderState();
    renderTitanCommandCenter();
    alert(`บันทึก ${filled.length} ทีมเข้าคลังแล้ว (ใส่คะแนนภายหลังได้ที่ปุ่ม ✏️ แก้ไข)`);
}

function loadHighScoreArchiveIntoActiveTeam(arcId) {
    const bundle = ensureTitanTargetTeams();
    const entry = (bundle.savedHighScores || []).find(x => x.id === arcId);
    if (!entry) return;
    const targetIdx = titanBuilderState.activeTeamIdx;

    const cleaned = (entry.heroes || []).slice(0, 5).map(id => {
        if (!id || !MY_ROSTER_DATA.some(r => r.id === id)) return null;
        return id;
    });
    while (cleaned.length < 5) cleaned.push(null);

    const skipped = (entry.heroes || []).filter(Boolean).length - cleaned.filter(Boolean).length;
    bundle.teams[targetIdx] = cleaned;
    bundle.meta[targetIdx].bestScore = entry.score || 0;
    if (entry.note) bundle.meta[targetIdx].note = entry.note;
    saveTitanBuilderState();
    renderTitanCommandCenter();
    if (skipped > 0) {
        alert(`โหลดทีมเรียบร้อยแล้ว (ข้ามฮีโร่ ${skipped} ตัวที่ไม่มีในคลังฮีโร่ของเราแล้ว)`);
    }
}

function deleteHighScoreArchiveEntry(arcId) {
    if (!confirm('ลบทีมนี้ออกจากคลังใช่ไหม?')) return;
    const found = findLibraryEntry(arcId);
    if (!found) return;
    const b = titanBuilderState.teamsByTarget[found.def.key];
    b.savedHighScores = (b.savedHighScores || []).filter(x => x.id !== arcId);
    saveTitanBuilderState();
    renderTeamLibrary();
}

// --- Team Library (aggregated across all titans; each entry bound to its titan target) ---
let teamLibraryUi = { filter: 'current', editId: null };

function getLibraryTargetDefs() {
    const defs = [];
    specialTitansList.forEach(t => {
        const em = ELEMENT_META[t.element]?.emoji || '';
        defs.push({
            key: 'special:' + t.id, kind: 'special', element: t.element, titanId: t.id,
            is14Star: !!t.is14Star,
            label: `${em} ${t.name || 'ไททันพิเศษ'}${t.is14Star ? ' (14★)' : ''}`
        });
    });
    Object.keys(ELEMENT_META).forEach(el => {
        defs.push({ key: 'general:' + el, kind: 'general', element: el, label: `${ELEMENT_META[el].emoji} ไททันธาตุ ${el}` });
    });
    return defs;
}

function collectLibraryEntries() {
    const out = [];
    getLibraryTargetDefs().forEach(def => {
        if (!titanBuilderState.teamsByTarget[def.key]) {
            titanBuilderState.teamsByTarget[def.key] = buildDefaultTeamsForTarget(def.key);
        }
        (titanBuilderState.teamsByTarget[def.key].savedHighScores || []).forEach(e => out.push({ e, def }));
    });
    return out;
}

function findLibraryEntry(id) {
    return collectLibraryEntries().find(x => x.e.id === id) || null;
}

function goToLibraryTarget(key) {
    if (key.startsWith('special:')) selectSpecialOrGeneralTitan(key.slice(8));
    else setGeneralTitanElement(key.slice(8));
}

function setTeamLibraryFilter(v) {
    teamLibraryUi.filter = v;
    teamLibraryUi.editId = null;
    renderTeamLibrary();
}

function renderTeamLibrary() {
    const wrap = document.getElementById('mySavedHighScoreTeamsList');
    if (!wrap) return;
    const all = collectLibraryEntries();
    const defs = getLibraryTargetDefs();
    const curKey = getTitanTargetStorageKey();
    const best = (key, myth) => all
        .filter(x => x.def.key === key && !!x.e.myth === myth)
        .reduce((m, x) => Math.max(m, x.e.score || 0), -1);
    const chip = (label, b, key) => {
        const has = b >= 0;
        const col = has ? '#6ee7b7' : '#fca5a5';
        return `<button type="button" class="filter-btn" style="padding:3px 8px; font-size:0.7rem; border-color:${col}; color:${col};" onclick="goToLibraryTarget('${key}')">${has ? '✅' : '❌'} ${label}${has ? ` 🏆${b.toLocaleString()}` : ''}</button>`;
    };

    const special14 = defs.filter(d => d.kind === 'special' && d.is14Star);
    const generals = defs.filter(d => d.kind === 'general');
    const done14 = special14.filter(d => best(d.key, false) >= 0).length;
    const doneN = generals.filter(d => best(d.key, false) >= 0).length;
    const doneM = generals.filter(d => best(d.key, true) >= 0).length;
    const coverage = `
        <div style="background:var(--bg-card); border:1px solid var(--border-default); border-radius:8px; padding:8px 10px; display:flex; flex-direction:column; gap:6px;">
            <div style="font-size:0.74rem; color:#fde047; font-weight:700;">📊 ความครบของข้อมูลในคลัง (กดเพื่อไปที่ไททันนั้น)</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">ไททัน 14★: ${done14}/${special14.length}</div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">${special14.map(d => chip(d.label, best(d.key, false), d.key)).join('') || '<span style="font-size:0.72rem; color:var(--text-muted);">ยังไม่มีไททัน 14★ ที่บันทึกไว้</span>'}</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">ธาตุทั่วไป: ${doneN}/${generals.length}</div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">${generals.map(d => chip(d.element, best(d.key, false), d.key)).join('')}</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">Myth Titan: ${doneM}/${generals.length}</div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">${generals.map(d => chip('Myth ' + d.element, best(d.key, true), d.key)).join('')}</div>
        </div>`;

    const f = teamLibraryUi.filter;
    const filterOpts = [
        ['current', '🎯 เฉพาะไททันที่เลือกอยู่'], ['all', '📚 ทั้งหมด'], ['myth', '🌟 Myth Titan ทั้งหมด'], ['special', '🐉 ไททัน 14★ ทั้งหมด'],
        ...Object.keys(ELEMENT_META).map(el => ['el:' + el, `${ELEMENT_META[el].emoji} ธาตุ ${el}`])
    ].map(([v, t]) => `<option value="${v}" ${f === v ? 'selected' : ''}>${t}</option>`).join('');

    let list = all.filter(x => {
        if (f === 'current') return x.def.key === curKey;
        if (f === 'myth') return !!x.e.myth;
        if (f === 'special') return x.def.kind === 'special';
        if (f.startsWith('el:')) return x.def.element === f.slice(3);
        return true;
    }).sort((a, b) => (b.e.score || 0) - (a.e.score || 0));

    const medals = ['🥇', '🥈', '🥉'];
    const cards = list.length === 0
        ? `<div style="padding:14px; text-align:center; color:var(--text-muted); background:var(--bg-card); border-radius:8px; border:1px dashed var(--border-default);">ยังไม่มีทีมในคลังตามตัวกรองนี้ — จัดทีมแล้วกด <b>"🏆 บันทึกเข้าคลัง"</b></div>`
        : list.map(({ e, def }, idx) => {
            const isMyth = !!e.myth;
            const titanTag = `${escapeHtmlText(def.label)}${isMyth ? ' • 🌟 Myth' : ''}`;
            if (teamLibraryUi.editId === e.id) return renderLibraryEditCard(e, def);
            const members = (e.heroes || []).map(id => MY_ROSTER_DATA.find(x => x.id === id)).filter(Boolean);
            const pwr = members.reduce((s, r) => s + (r.nowPower || 0), 0);
            const isHere = def.key === curKey;
            const loadBtn = isHere
                ? `<button type="button" class="filter-btn" style="padding:3px 9px; font-size:0.72rem; border-color:#34d399; color:#6ee7b7;" onclick="loadHighScoreArchiveIntoActiveTeam('${e.id}')">📥 โหลดลงทีม ${titanBuilderState.activeTeamIdx + 1}</button>`
                : `<button type="button" class="filter-btn" style="padding:3px 9px; font-size:0.72rem; border-color:#60a5fa; color:#93c5fd;" onclick="goToLibraryTarget('${def.key}')">🎯 ไปที่ไททันนี้</button>`;
            return `
            <div class="highscore-card">
                <div style="font-size:0.7rem; color:#fde047; font-weight:700;">${titanTag}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="font-weight:800; color:#fff;">${medals[idx] || '#' + (idx + 1)} ${escapeHtmlText(e.name || 'ทีมบันทึกสถิติ')}</span>
                    <span class="r-pill r-pill-now">🏆 ${e.score ? e.score.toLocaleString() : 'ยังไม่ระบุ'}${isMyth && e.score2 ? ` / ครั้งที่ 2: ${e.score2.toLocaleString()}` : ''}</span>
                </div>
                <div style="font-size:0.74rem; color:#cbd5e1;">
                    ${members.map(m => `${ELEMENT_META[m.element].emoji}${escapeHtmlText(m.name)}`).join(' • ') || '—'} <span style="color:#f1c40f;">(⚡${pwr})</span>
                </div>
                ${e.note ? `<div style="font-size:0.71rem; color:#93c5fd;">📝 ${escapeHtmlText(e.note)}</div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; gap:6px; flex-wrap:wrap;">
                    <span style="font-size:0.68rem; color:var(--text-muted);">${e.savedAt || ''}</span>
                    <div style="display:flex; gap:6px;">
                        ${loadBtn}
                        <button type="button" class="filter-btn" style="padding:3px 7px; font-size:0.72rem;" onclick="teamLibraryUi.editId='${e.id}'; renderTeamLibrary();">✏️ แก้ไข</button>
                        <button type="button" class="filter-btn" style="padding:3px 7px; font-size:0.72rem; color:#fca5a5;" onclick="deleteHighScoreArchiveEntry('${e.id}')">×</button>
                    </div>
                </div>
            </div>`;
        }).join('');

    wrap.innerHTML = `
        ${coverage}
        <select class="filter-select" onchange="setTeamLibraryFilter(this.value)">${filterOpts}</select>
        ${cards}`;
}

function renderLibraryEditCard(e, def) {
    const opts = (sel) => `<option value="">— ว่าง —</option>` + [...MY_ROSTER_DATA]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(r => `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${ELEMENT_META[r.element].emoji} ${escapeHtmlText(r.name)} (⚡${r.nowPower || 0})</option>`).join('');
    const heroes = [...(e.heroes || [])];
    while (heroes.length < 5) heroes.push(null);
    const inp = 'class="search-input" style="padding:5px 8px; width:100%;"';
    return `
    <div class="highscore-card" style="border-color:#f1c40f;">
        <div style="font-size:0.72rem; color:#fde047; font-weight:700;">✏️ แก้ไข • ${escapeHtmlText(def.label)}</div>
        <input type="text" id="libEditName" ${inp} value="${escapeHtmlText(e.name || '')}" placeholder="ชื่อทีม">
        <div style="display:flex; gap:6px;">
            <input type="text" id="libEditScore" ${inp} value="${e.score || ''}" placeholder="คะแนนสูงสุด">
            ${def.kind === 'general' ? `<input type="text" id="libEditScore2" ${inp} value="${e.score2 || ''}" placeholder="Myth ครั้งที่ 2">` : ''}
        </div>
        ${def.kind === 'general' ? `<label style="font-size:0.75rem;"><input type="checkbox" id="libEditMyth" ${e.myth ? 'checked' : ''}> 🌟 Myth Titan</label>` : ''}
        ${heroes.slice(0, 5).map((h, i) => `<select class="filter-select libEditHero" style="width:100%;">${opts(h)}</select>`).join('')}
        <input type="text" id="libEditNote" ${inp} value="${escapeHtmlText(e.note || '')}" placeholder="โน้ต">
        <div style="display:flex; gap:6px; justify-content:flex-end;">
            <button type="button" class="filter-btn" style="border-color:#34d399; color:#6ee7b7;" onclick="saveLibraryEdit('${e.id}')">💾 บันทึก</button>
            <button type="button" class="filter-btn" onclick="teamLibraryUi.editId=null; renderTeamLibrary();">ยกเลิก</button>
        </div>
    </div>`;
}

function saveLibraryEdit(id) {
    const found = findLibraryEntry(id);
    if (!found) return;
    const e = found.e;
    const num = (elId) => Math.max(0, parseInt(String(document.getElementById(elId)?.value || '').replace(/[^0-9]/g, ''), 10) || 0);
    e.name = document.getElementById('libEditName').value.trim() || e.name;
    e.score = num('libEditScore');
    if (document.getElementById('libEditScore2')) e.score2 = num('libEditScore2');
    const mythEl = document.getElementById('libEditMyth');
    if (mythEl) e.myth = mythEl.checked;
    e.note = document.getElementById('libEditNote').value.trim();
    const picked = [...document.querySelectorAll('.libEditHero')].map(s => s.value || null);
    const dup = picked.filter(Boolean).find((h, i, a) => a.indexOf(h) !== i);
    if (dup) { alert('มีฮีโร่ซ้ำกันในทีมเดียวกัน กรุณาแก้ไขก่อนบันทึกครับ'); return; }
    e.heroes = picked;
    e.savedAt = new Date().toISOString().slice(0, 10);
    teamLibraryUi.editId = null;
    saveTitanBuilderState();
    renderTeamLibrary();
}

function renderSavedHighScoreArchive(bundle) {
    renderTeamLibrary();
}

// --- Reference Meta Team & Missing-Hero Substitute Finder Engine ---
let refDraftState = {
    loadedTargetKey: null,
    activeRefId: 'new',
    title: '',
    refScore: 0,
    note: '',
    heroes: [null, null, null, null, null], // hero base names
    customSubOverrides: {} // slotIdx -> rosterId
};

function getAllKnownHeroCatalog() {
    const seen = new Set();
    const out = [];
    BASE_HEROES_DATA.forEach(h => {
        const k = normalizeSearchStr(h.name);
        if (!k || seen.has(k)) return;
        seen.add(k);
        out.push({
            name: h.name,
            element: h.element || 'Fire',
            mana_speed: h.mana_speed || 'Average',
            roles: h.roles || [],
            thumb: h.thumb || null,
            max_power: h.max_power || null,
            class: h.class || '',
            baseObj: h
        });
    });
    MY_ROSTER_DATA.forEach(r => {
        const bname = r.baseName || r.name;
        const k = normalizeSearchStr(bname);
        if (!k || seen.has(k)) return;
        seen.add(k);
        out.push({
            name: bname,
            element: r.element || 'Fire',
            mana_speed: r.speed || 'Average',
            roles: [],
            thumb: null,
            max_power: r.nowPower || null,
            class: r.heroClass || '',
            baseObj: null
        });
    });
    return out;
}

function getReferenceTeamsForCurrentTarget(cfg, bundle) {
    const list = [];
    if (cfg.isSpecial) {
        const sp = specialTitansList.find(t => t.id === cfg.id);
        if (sp && Array.isArray(sp.referenceTeams)) {
            sp.referenceTeams.forEach(rt => list.push({ ...rt, _fromSpecialDb: true }));
        }
    }
    if (bundle && Array.isArray(bundle.customRefTeams)) {
        bundle.customRefTeams.forEach(rt => {
            if (!list.some(x => x.id === rt.id)) list.push(rt);
        });
    }
    return list;
}

function syncRefDraftForTarget(cfg, bundle) {
    const tKey = getTitanTargetStorageKey();
    if (refDraftState.loadedTargetKey === tKey) return;
    refDraftState.loadedTargetKey = tKey;
    refDraftState.customSubOverrides = {};

    const refs = getReferenceTeamsForCurrentTarget(cfg, bundle);
    if (refs.length > 0) {
        loadRefTeamIntoDraft(refs[0]);
    } else {
        refDraftState.activeRefId = 'new';
        refDraftState.title = '';
        refDraftState.refScore = 0;
        refDraftState.note = '';
        refDraftState.heroes = [null, null, null, null, null];
    }
}

function loadRefTeamIntoDraft(rt) {
    refDraftState.activeRefId = rt.id || 'new';
    refDraftState.title = rt.title || '';
    refDraftState.refScore = rt.refScore || 0;
    refDraftState.note = rt.note || '';
    const hArr = Array.isArray(rt.heroes) ? rt.heroes.slice(0, 5) : [];
    while (hArr.length < 5) hArr.push(null);
    refDraftState.heroes = hArr;
    refDraftState.customSubOverrides = {};
}

function onSelectReferenceTeam(refId) {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    if (refId === 'new') {
        createNewReferenceTeamDraft();
        return;
    }
    const refs = getReferenceTeamsForCurrentTarget(cfg, bundle);
    const found = refs.find(r => r.id === refId);
    if (found) {
        loadRefTeamIntoDraft(found);
        renderReferenceTeamSection(cfg, bundle);
    }
}

function createNewReferenceTeamDraft() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    refDraftState.activeRefId = 'new';
    refDraftState.title = '';
    refDraftState.refScore = 0;
    refDraftState.note = '';
    refDraftState.heroes = [null, null, null, null, null];
    refDraftState.customSubOverrides = {};
    renderReferenceTeamSection(cfg, bundle);
}

function saveActiveReferenceTeam() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    if (refDraftState.heroes.filter(Boolean).length === 0) {
        alert('กรุณาเลือกฮีโร่ในทีมตัวอย่างอย่างน้อย 1 ตัวก่อนบันทึกครับ');
        return;
    }
    const id = (refDraftState.activeRefId && refDraftState.activeRefId !== 'new')
        ? refDraftState.activeRefId
        : ('ref-' + Date.now().toString(36));
    const record = {
        id,
        title: refDraftState.title.trim() || `ทีมตัวอย่าง (${cfg.name})`,
        refScore: Math.max(0, parseInt(refDraftState.refScore, 10) || 0),
        heroes: [...refDraftState.heroes],
        note: refDraftState.note || ''
    };

    if (cfg.isSpecial) {
        const sp = specialTitansList.find(t => t.id === cfg.id);
        if (sp) {
            if (!Array.isArray(sp.referenceTeams)) sp.referenceTeams = [];
            const idx = sp.referenceTeams.findIndex(x => x.id === id);
            if (idx !== -1) sp.referenceTeams[idx] = record;
            else sp.referenceTeams.push(record);
            saveSpecialTitansData();
        }
    } else {
        if (!Array.isArray(bundle.customRefTeams)) bundle.customRefTeams = [];
        const idx = bundle.customRefTeams.findIndex(x => x.id === id);
        if (idx !== -1) bundle.customRefTeams[idx] = record;
        else bundle.customRefTeams.push(record);
    }

    refDraftState.activeRefId = id;
    saveTitanBuilderState();
    renderReferenceTeamSection(cfg, bundle);
    alert('บันทึกทีมตัวอย่างเรียบร้อยแล้วครับ!');
}

function deleteActiveReferenceTeam() {
    const id = refDraftState.activeRefId;
    if (!id || id === 'new') return;
    if (!confirm('ต้องการลบทีมตัวอย่างนี้ออกใช่หรือไม่?')) return;
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();

    if (cfg.isSpecial) {
        const sp = specialTitansList.find(t => t.id === cfg.id);
        if (sp && Array.isArray(sp.referenceTeams)) {
            sp.referenceTeams = sp.referenceTeams.filter(x => x.id !== id);
            saveSpecialTitansData();
        }
    }
    if (Array.isArray(bundle.customRefTeams)) {
        bundle.customRefTeams = bundle.customRefTeams.filter(x => x.id !== id);
    }
    refDraftState.loadedTargetKey = null;
    saveTitanBuilderState();
    renderReferenceTeamSection(cfg, bundle);
}

function analyzeReferenceHeroProfile(heroName) {
    const base = lookupBaseHero(heroName);
    const rosterMatch = MY_ROSTER_DATA.find(r =>
        normalizeSearchStr(r.baseName || r.name) === normalizeSearchStr(heroName)
    );
    const lines = base ? (base.special_description || []) : [];
    const txt = lines.join(' ').toLowerCase();
    const roles = new Set(base && base.roles ? base.roles : []);
    const element = (base && base.element) || (rosterMatch && rosterMatch.element) || 'Fire';
    const speed = ((base && base.mana_speed) || (rosterMatch && rosterMatch.speed) || 'Average').toLowerCase();

    const hasOverheal = /boosts health|temporary hp/.test(txt);
    const hasSkillCrit = /skill crit/.test(txt);
    const hasSkillDmgBuff = /skill damage|special skill damage/.test(txt);
    const hasMinion = /minion|demon|devil/.test(txt) || roles.has('Minion') || normalizeSearchStr(heroName) === 'xolotl';
    const isBigSniper = /deals (38\d|39\d|4\d\d|5\d\d|6\d\d)% damage/.test(txt);
    const givesBuffs = hasOverheal || hasSkillCrit || hasSkillDmgBuff ||
        /all allies get \+|all allies gain|regenerate \d+|element awaken|elemental awaken/.test(txt);

    return {
        name: heroName,
        base,
        element,
        isFast: speed.includes('fast'),
        roles,
        hasOverheal,
        hasSkillCrit,
        hasSkillDmgBuff,
        hasMinion,
        isBigSniper,
        givesBuffs
    };
}

function computeSubstitutesForReferenceTeam(refHeroes, cfg, blockedIdsSet = new Set()) {
    const usedIds = new Set(blockedIdsSet);
    const results = [null, null, null, null, null];

    // Pass 0: manual overrides (user picked any hero from own roster for this slot)
    refHeroes.forEach((hName, slotIdx) => {
        if (!hName) return;
        const ov = refDraftState.customSubOverrides[slotIdx];
        const ovHero = ov ? MY_ROSTER_DATA.find(r => r.id === ov) : null;
        if (ovHero && !usedIds.has(ovHero.id)) {
            usedIds.add(ovHero.id);
            results[slotIdx] = { status: 'custom', refName: hName, chosenHero: ovHero, alternatives: [] };
        }
    });

    // Pass 1: Match heroes we ALREADY OWN in MY_ROSTER_DATA
    refHeroes.forEach((hName, slotIdx) => {
        if (!hName || results[slotIdx]) return;
        const normTarget = normalizeSearchStr(hName);
        const ownedCopies = MY_ROSTER_DATA
            .filter(r => !usedIds.has(r.id) && (normalizeSearchStr(r.baseName) === normTarget || normalizeSearchStr(r.name) === normTarget))
            .sort((a, b) => (b.nowPower || 0) - (a.nowPower || 0));

        if (ownedCopies.length > 0) {
            const chosen = refDraftState.customSubOverrides[slotIdx] && ownedCopies.some(x => x.id === refDraftState.customSubOverrides[slotIdx])
                ? ownedCopies.find(x => x.id === refDraftState.customSubOverrides[slotIdx])
                : ownedCopies[0];
            usedIds.add(chosen.id);
            results[slotIdx] = {
                status: 'owned',
                refName: hName,
                chosenHero: chosen,
                alternatives: ownedCopies.map(c => ({ hero: c, reason: 'มีตัวจริงในคลัง' }))
            };
        }
    });

    // Count elements already present in owned teammates (for Element Awaken bonus matching)
    const teamElements = new Set(results.filter(Boolean).map(x => x.chosenHero.element));
    const counterElm = ELEMENT_META[cfg.element]?.counterBy || 'Fire';

    // Pass 2: Find best roster substitutes for MISSING heroes!
    refHeroes.forEach((hName, slotIdx) => {
        if (!hName || results[slotIdx]) return;
        const prof = analyzeReferenceHeroProfile(hName);

        const candidates = MY_ROSTER_DATA
            .filter(r => !usedIds.has(r.id))
            .map(r => {
                const tr = inspectHeroTitanTraits(r);
                const b = lookupBaseHero(r);
                const rRoles = new Set(b && b.roles ? b.roles : []);
                let score = (r.nowPower || 0) / 22;
                const reasons = [];

                // Strict penalties against Titan's deadly traps
                if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) {
                    score -= 600;
                }
                if (cfg.mechanicRule === 'debuff_counter' && tr.appliesDebuff) {
                    score -= 600;
                }

                // Match key functional roles of the missing hero
                if (prof.hasOverheal && tr.hasOverheal) { score += 95; reasons.push('Boost HP ทะลุหลอด'); }
                if ((prof.hasSkillCrit || prof.hasSkillDmgBuff) && (tr.hasSkillDmgBuff || tr.hasSkillCrit)) {
                    score += 88; reasons.push('คูณดาเมจสกิล (+Skill Dmg)');
                }
                if ((prof.roles.has('Heal') || prof.hasSkillCrit) && rRoles.has('Heal')) {
                    score += 72; reasons.push('ฮีลเลี้ยงทีม');
                }
                if (prof.roles.has('EDD') && rRoles.has('EDD')) {
                    score += (r.element === prof.element ? 120 : 65);
                    reasons.push('ลดเกราะธาตุ (EDD)');
                }
                if (prof.roles.has('Def Down') && rRoles.has('Def Down')) {
                    score += 78; reasons.push('ลดเกราะปกติ');
                }
                if (prof.roles.has('Atk Up') && rRoles.has('Atk Up')) {
                    score += 72; reasons.push('บัฟโจมตี (+Atk)');
                }
                if (prof.hasMinion && tr.hasMinion) {
                    score += (cfg.mechanicRule === 'minion_enhancement' ? 105 : 65);
                    reasons.push('เสก Minion/Demon');
                }
                if (prof.isBigSniper) {
                    const bTxt = b ? (b.special_description || []).join(' ').toLowerCase() : '';
                    if (/deals (35\d|38\d|4\d\d|5\d\d|6\d\d)%/.test(bTxt) || tr.hasLowHpExec) {
                        score += 75; reasons.push('ปืนใหญ่ยิงแรง');
                    }
                }
                if (cfg.mechanicRule === 'debuff_counter' && !tr.appliesDebuff && tr.givesBuffs) {
                    score += 55; reasons.push('แจกบัฟไร้ดีบัฟ');
                }
                if (prof.isFast && (r.speed || '').toLowerCase().includes('fast')) {
                    score += 24; reasons.push('สปีด Fast');
                }
                if (r.element === prof.element) {
                    score += 26; reasons.push(`ธาตุ ${r.element} ตรงต้นฉบับ`);
                } else if (cfg.mechanicRule === 'debuff_counter' && teamElements.has(r.element)) {
                    score += 22; reasons.push(`รับโบนัสธาตุ ${r.element} ร่วมกับทีม`);
                } else if (cfg.mechanicRule !== 'debuff_counter' && r.element === counterElm) {
                    score += 28; reasons.push(`สีชนะทางไททัน (${counterElm})`);
                }

                if (reasons.length === 0) reasons.push(`พลังสูง (${r.speed})`);
                return { hero: r, score, reason: reasons.slice(0, 3).join(' + ') };
            })
            .filter(c => c.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6);

        const overrideId = refDraftState.customSubOverrides[slotIdx];
        const chosenEntry = (overrideId && candidates.some(c => c.hero.id === overrideId))
            ? candidates.find(c => c.hero.id === overrideId)
            : (candidates[0] || null);

        if (chosenEntry) usedIds.add(chosenEntry.hero.id);
        results[slotIdx] = {
            status: 'missing',
            refName: hName,
            chosenHero: chosenEntry ? chosenEntry.hero : null,
            chosenReason: chosenEntry ? chosenEntry.reason : 'ไม่พบตัวแทนที่เหมาะสม',
            alternatives: candidates
        };
    });

    return results;
}

function onChangeRefSubstituteSelect(slotIdx, rosterId) {
    if (rosterId) refDraftState.customSubOverrides[slotIdx] = rosterId;
    else delete refDraftState.customSubOverrides[slotIdx];
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    renderReferenceTeamSection(cfg, bundle);
}

function runRefAutoMatch() {
    if (refDraftState.heroes.filter(Boolean).length === 0) {
        alert('กรุณาเลือกฮีโร่ในทีมตัวอย่างด้านบนก่อนครับ');
        return;
    }
    refDraftState.customSubOverrides = {};
    renderReferenceTeamSection(getActiveTitanConfig(), ensureTitanTargetTeams());
    document.getElementById('refSubstituteResultBox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function saveRefSubstituteToLibrary() {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    if (refDraftState.heroes.filter(Boolean).length === 0) {
        alert('กรุณาเลือกฮีโร่ในทีมตัวอย่างก่อนครับ');
        return;
    }
    const mapped = computeSubstitutesForReferenceTeam(refDraftState.heroes, cfg);
    const ids = mapped.map(m => (m && m.chosenHero) ? m.chosenHero.id : null);
    if (ids.filter(Boolean).length === 0) {
        alert('ยังไม่มีฮีโร่ในทีมเทียบเคียงให้บันทึกครับ');
        return;
    }
    const raw = prompt('คะแนนที่ทีมนี้ทำได้จริง (เว้นว่างหรือ 0 ถ้ายังไม่ได้ลอง):', '');
    if (raw === null) return;
    const score = Math.max(0, parseInt(String(raw).replace(/[^0-9]/g, ''), 10) || 0);
    const noteDefault = `[เทียบเคียงจาก ${refDraftState.title || 'ทีมตัวอย่าง'}${refDraftState.refScore ? ' 🏆' + refDraftState.refScore.toLocaleString() : ''}] ${refDraftState.note || ''}`.trim();
    const note = prompt('โน้ตของทีมนี้ (แก้ไขได้):', noteDefault);
    if (note === null) return;
    const myth = askMythFlag(cfg);
    if (!Array.isArray(bundle.savedHighScores)) bundle.savedHighScores = [];
    bundle.savedHighScores.push({
        id: 'hs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
        name: `เทียบเคียง: ${refDraftState.title || 'ทีมตัวอย่าง'}`,
        score, score2: 0, myth,
        heroes: ids, note,
        savedAt: new Date().toISOString().slice(0, 10)
    });
    bundle.savedHighScores.sort((a, b) => (b.score || 0) - (a.score || 0));
    saveTitanBuilderState();
    renderTitanCommandCenter();
    alert('บันทึกทีมเทียบเคียงเข้าคลังแล้ว (แก้ไขฮีโร่/คะแนนภายหลังได้ที่ปุ่ม ✏️ ในคลัง)');
}

function applySubstitutedRefTeamToSlot(targetTeamIdx) {
    const cfg = getActiveTitanConfig();
    const bundle = ensureTitanTargetTeams();
    if (refDraftState.heroes.filter(Boolean).length === 0) {
        alert('กรุณาเลือกฮีโร่ในทีมตัวอย่างด้านบนก่อนครับ');
        return;
    }

    const blocked = new Set(); // no cross-team restriction

    const mapped = computeSubstitutesForReferenceTeam(refDraftState.heroes, cfg, blocked);
    const finalIds = mapped.map(m => (m && m.chosenHero) ? m.chosenHero.id : null);

    bundle.teams[targetTeamIdx] = finalIds;
    if (refDraftState.note) {
        bundle.meta[targetTeamIdx].note = `[แปลงจาก ${refDraftState.title || 'ทีมตัวอย่าง'}] ${refDraftState.note}`;
    }
    titanBuilderState.activeTeamIdx = targetTeamIdx;
    saveTitanBuilderState();
    renderTitanCommandCenter();
    document.getElementById('titanTeamTabsBar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderReferenceTeamSection(cfg, bundle) {
    syncRefDraftForTarget(cfg, bundle);

    const dd = document.getElementById('refTeamSelectDropdown');
    const refs = getReferenceTeamsForCurrentTarget(cfg, bundle);
    if (dd) {
        dd.innerHTML = [
            ...refs.map(rt => `<option value="${rt.id}" ${refDraftState.activeRefId === rt.id ? 'selected' : ''}>🌟 ${escapeHtmlText(rt.title)}${rt.refScore ? ` (🏆 ${rt.refScore.toLocaleString()})` : ''}</option>`),
            `<option value="new" ${refDraftState.activeRefId === 'new' ? 'selected' : ''}>➕ กำหนดทีมตัวอย่างเอง...</option>`
        ].join('');
    }
    const delBtn = document.getElementById('btnDeleteRefTeam');
    if (delBtn) delBtn.style.display = (refDraftState.activeRefId && refDraftState.activeRefId !== 'new') ? 'inline-block' : 'none';

    const titleInp = document.getElementById('refTeamTitleInput');
    const scoreInp = document.getElementById('refTeamScoreInput');
    const noteInp = document.getElementById('refTeamNoteInput');
    if (titleInp && document.activeElement !== titleInp) titleInp.value = refDraftState.title || '';
    if (scoreInp && document.activeElement !== scoreInp) scoreInp.value = refDraftState.refScore > 0 ? refDraftState.refScore : '';
    if (noteInp && document.activeElement !== noteInp) noteInp.value = refDraftState.note || '';

    // Render 5 Reference Slots
    const refGrid = document.getElementById('refTeamSlotsGrid');
    const catalog = getAllKnownHeroCatalog();
    if (refGrid) {
        refGrid.innerHTML = refDraftState.heroes.map((hName, slotIdx) => {
            if (!hName) {
                return `
                    <div class="hero-slot-card" style="min-height:142px; border-color:rgba(168,85,247,0.45);" onclick="openHeroPickerModal('ref_titan', ${slotIdx})">
                        <div style="font-size:0.72rem; color:#d8b4fe; font-weight:700;">ตัวอย่างช่อง ${slotIdx + 1}</div>
                        <div style="font-size:1.45rem; margin:6px 0; color:#c084fc;">➕</div>
                        <div style="font-size:0.71rem; color:var(--text-muted);">เลือกฮีโร่ตัวอย่าง (ทุกตัวในเกม)</div>
                    </div>
                `;
            }
            const catItem = catalog.find(c => normalizeSearchStr(c.name) === normalizeSearchStr(hName));
            const elmName = catItem ? catItem.element : 'Fire';
            const elm = ELEMENT_META[elmName] || ELEMENT_META.Fire;
            const isOwned = MY_ROSTER_DATA.some(r =>
                normalizeSearchStr(r.baseName || r.name) === normalizeSearchStr(hName)
            );
            return `
                <div class="hero-slot-card filled" style="min-height:142px; border-color:${isOwned ? '#2ed573' : '#f59e0b'};" onclick="openHeroPickerModal('ref_titan', ${slotIdx})">
                    <button type="button" class="slot-remove-btn" onclick="event.stopPropagation(); refDraftState.heroes[${slotIdx}]=null; delete refDraftState.customSubOverrides[${slotIdx}]; renderReferenceTeamSection(getActiveTitanConfig(), ensureTitanTargetTeams());">×</button>
                    <div style="font-size:0.66rem; color:#d8b4fe; font-weight:700;">ตัวอย่างช่อง ${slotIdx + 1}</div>
                    ${catItem && catItem.thumb ? `<img src="thumbs/${catItem.thumb}" class="slot-thumb" style="width:56px;height:56px;border-color:${isOwned ? '#2ed573' : '#f59e0b'};">` : `<div style="font-size:1.8rem; margin:6px 0;">${elm.emoji}</div>`}
                    <div style="font-weight:800; font-size:0.8rem; margin-top:4px; color:#fff;">${elm.emoji} ${escapeHtmlText(hName)}</div>
                    <span class="r-pill ${isOwned ? 'r-pill-status' : 'r-pill-now'}" style="margin-top:4px; font-size:0.64rem;">
                        ${isOwned ? '✅ เรามีในคลัง' : '🔄 ไม่มี (หาตัวแทน)'}
                    </span>
                </div>
            `;
        }).join('');
    }

    // Render Slot-by-Slot Substitute Comparison
    const resBox = document.getElementById('refSubstituteResultBox');
    if (!resBox) return;
    if (refDraftState.heroes.every(x => !x)) {
        resBox.innerHTML = '';
        return;
    }

    const mapped = computeSubstitutesForReferenceTeam(refDraftState.heroes, cfg);
    const totalSubPower = mapped.reduce((s, m) => s + (m && m.chosenHero ? (m.chosenHero.nowPower || 0) : 0), 0);
    const missingCount = mapped.filter(m => m && m.status === 'missing').length;

    const rosterByPower = [...MY_ROSTER_DATA].sort((a, b) => (b.nowPower || 0) - (a.nowPower || 0));
    const rowsHtml = mapped.map((m, slotIdx) => {
        if (!m) return '';
        const altIds = new Set((m.alternatives || []).map(a => a.hero.id));
        const chosenId = m.chosenHero ? m.chosenHero.id : '';
        const altOpts = (m.alternatives || []).map((alt, aIdx) => {
            const h = alt.hero;
            const em = ELEMENT_META[h.element] || ELEMENT_META.Fire;
            return `<option value="${h.id}" ${chosenId === h.id ? 'selected' : ''}>#${aIdx + 1} ${em.emoji} ${escapeHtmlText(h.name)} (⚡${h.nowPower}) — ${escapeHtmlText(alt.reason)}</option>`;
        }).join('');
        const allOpts = rosterByPower.filter(r => !altIds.has(r.id)).map(r => {
            const em = ELEMENT_META[r.element] || ELEMENT_META.Fire;
            return `<option value="${r.id}" ${chosenId === r.id ? 'selected' : ''}>${em.emoji} ${escapeHtmlText(r.name)} (⚡${r.nowPower || 0})</option>`;
        }).join('');
        const isOwned = m.status === 'owned';
        const isCustom = m.status === 'custom';
        const cls = isOwned ? 'owned-match' : 'missing-sub';
        const label = isOwned
            ? `<span style="color:#4ade80; font-weight:700;">✅ มีตัวจริง:</span>`
            : (isCustom ? `<span style="color:#93c5fd; font-weight:700;">✏️ ปรับเอง แทน:</span>` : `<span style="color:#fbbf24; font-weight:700;">❌ ขาด:</span>`);
        return `
            <div class="sub-mapper-row ${cls}">
                <div style="font-size:0.82rem;"><span style="color:var(--text-muted);">ช่อง ${slotIdx + 1}</span> ${label} <b>${escapeHtmlText(m.refName)}</b></div>
                <div style="text-align:center; color:#fbbf24; font-weight:800;">➔</div>
                <select class="filter-select" style="width:100%;" onchange="onChangeRefSubstituteSelect(${slotIdx}, this.value)">
                    ${isCustom ? '<option value="">↩️ ให้ระบบเลือกให้ (แนะนำ)</option>' : ''}
                    ${altOpts ? `<optgroup label="ระบบแนะนำ">${altOpts}</optgroup>` : ''}
                    <optgroup label="ฮีโร่ทั้งหมดที่เรามี (เลือกปรับเอง)">${allOpts}</optgroup>
                </select>
            </div>`;
    }).join('');

    resBox.innerHTML = `
        <div style="background:rgba(168,85,247,0.08); border:1px solid rgba(168,85,247,0.35); border-radius:10px; padding:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div style="font-size:0.86rem; font-weight:800; color:#e9d5ff;">
                    ✨ ผลลัพธ์การจับคู่เข้าคลังฮีโร่ของเรา (${missingCount === 0 ? 'เรามีครบทั้ง 5 ตัว!' : `หาตัวแทนให้แล้ว ${missingCount} ตำแหน่ง`} • พลังรวม ⚡${totalSubPower.toLocaleString()})
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="filter-btn" style="padding:5px 11px; font-size:0.76rem; border-color:#a855f7; color:#e9d5ff;" onclick="runRefAutoMatch()">🔄 จัดใหม่อัตโนมัติ</button>
                    <button type="button" class="filter-btn active" style="padding:5px 11px; font-size:0.76rem;" onclick="applySubstitutedRefTeamToSlot(0)">📥 ใส่ทีม 1</button>
                    <button type="button" class="filter-btn" style="padding:5px 11px; font-size:0.76rem; border-color:#60a5fa; color:#93c5fd;" onclick="applySubstitutedRefTeamToSlot(1)">📥 ใส่ทีม 2</button>
                    <button type="button" class="filter-btn" style="padding:5px 11px; font-size:0.76rem; border-color:#fb7185; color:#fda4af;" onclick="applySubstitutedRefTeamToSlot(2)">📥 ใส่ทีม 3</button>
                    <button type="button" class="filter-btn" style="padding:5px 11px; font-size:0.76rem; border-color:#fde047; color:#fde047;" onclick="saveRefSubstituteToLibrary()">💾 เซฟทีมนี้เข้าคลัง</button>
                </div>
            </div>
            <div class="sub-mapper-list">${rowsHtml}</div>
        </div>
    `;
}

// --- Special Titan Add / Edit / Upload / Delete / Export Modal ---
function onTitanFormStarToggle() {
    const is14 = document.getElementById('tfIs14Star').value === '14';
    const lbl = document.getElementById('tfNameLabel');
    const inp = document.getElementById('tfName');
    if (lbl) {
        lbl.innerHTML = is14
            ? 'ชื่อไททัน <span style="color:#ff4757;">* (จำเป็นสำหรับ 14★)</span>'
            : 'ชื่อไททัน <span style="color:var(--text-muted);">(ไม่บังคับสำหรับต่ำกว่า 14★)</span>';
    }
    if (inp) {
        inp.placeholder = is14 ? 'เช่น Behemoth, Nightmare, Golden Roc...' : 'เว้นว่างได้ (ระบบจะใช้ธาตุและสีสะท้อนแทน)';
    }
}

function openTitanFormModal(editId = null, focusImage = false) {
    const modal = document.getElementById('titanFormModal');
    if (!modal) return;
    document.getElementById('tfImageFile').value = '';
    const existing = editId ? specialTitansList.find(t => t.id === editId) : null;

    document.getElementById('titanFormModalTitle').textContent = existing
        ? `✏️ แก้ไขข้อมูลไททันพิเศษ: ${existing.name || existing.element}`
        : '➕ บันทึกข้อมูลไททันพิเศษตัวใหม่';
    document.getElementById('tfEditId').value = existing ? existing.id : '';
    document.getElementById('tfIs14Star').value = (!existing || existing.is14Star) ? '14' : 'other';
    document.getElementById('tfName').value = existing ? (existing.name || '') : '';
    document.getElementById('tfElement').value = existing ? (existing.element || 'Fire') : 'Fire';
    document.getElementById('tfReflect').value = existing ? (existing.reflectElement || 'none') : 'none';
    document.getElementById('tfSkillName').value = existing ? (existing.skillName || '') : '';
    document.getElementById('tfMechanicRule').value = existing ? (existing.mechanicRule || 'standard') : 'standard';
    document.getElementById('tfSkillDesc').value = existing ? (existing.skillDesc || '') : '';
    document.getElementById('tfTacticalHint').value = existing ? (existing.tacticalHint || '') : '';
    document.getElementById('tfImagePath').value = existing ? (existing.image || '') : '';

    const prev = document.getElementById('tfImagePreview');
    if (existing && existing.image) {
        prev.src = existing.image;
        prev.style.display = 'block';
    } else {
        prev.src = '';
        prev.style.display = 'none';
    }

    document.getElementById('btnDeleteSpecialTitan').style.display = existing ? 'inline-block' : 'none';
    onTitanFormStarToggle();
    modal.classList.add('open');
    if (focusImage) setTimeout(() => document.getElementById('tfImageFile')?.scrollIntoView({ block: 'center' }), 60);
}

function closeTitanFormModal() {
    const modal = document.getElementById('titanFormModal');
    if (modal) modal.classList.remove('open');
}

function processTitanImageFile(file) {
    if (!file || !/^image\//.test(file.type || '')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxW = 720, maxH = 480;
            let w = img.width, h = img.height;
            const ratio = Math.min(maxW / w, maxH / h, 1);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
            document.getElementById('tfImagePath').value = dataUrl;
            previewTitanImagePath();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function handleTitanImageUpload(event) {
    const file = event.target.files && event.target.files[0];
    processTitanImageFile(file);
}

function previewTitanImagePath() {
    const v = document.getElementById('tfImagePath').value.trim();
    const prev = document.getElementById('tfImagePreview');
    if (v) { prev.src = v; prev.style.display = 'block'; }
    else { prev.src = ''; prev.style.display = 'none'; }
}

// Paste an image (Ctrl+V) or drop one while the titan form is open
document.addEventListener('paste', (ev) => {
    const modal = document.getElementById('titanFormModal');
    if (!modal || !modal.classList.contains('open')) return;
    const items = (ev.clipboardData && ev.clipboardData.items) || [];
    for (const it of items) {
        if (it.kind === 'file' && /^image\//.test(it.type)) {
            processTitanImageFile(it.getAsFile());
            ev.preventDefault();
            return;
        }
    }
});

function quickDeleteSpecialTitan(id) {
    document.getElementById('tfEditId').value = id;
    deleteCurrentSpecialTitan();
}

function saveSpecialTitanFromModal() {
    const editId = document.getElementById('tfEditId').value.trim();
    const is14Star = document.getElementById('tfIs14Star').value === '14';
    const name = document.getElementById('tfName').value.trim();
    const element = document.getElementById('tfElement').value;
    const reflectElement = document.getElementById('tfReflect').value || 'none';
    const skillName = document.getElementById('tfSkillName').value.trim();
    const mechanicRule = document.getElementById('tfMechanicRule').value;
    const skillDesc = document.getElementById('tfSkillDesc').value.trim();
    const tacticalHint = document.getElementById('tfTacticalHint').value.trim();
    const image = document.getElementById('tfImagePath').value.trim();

    if (is14Star && !name) {
        alert('กรณีเป็นไททัน 14 ดาว กรุณาระบุชื่อไททันด้วยครับ (เช่น Behemoth, Nightmare)');
        document.getElementById('tfName').focus();
        return;
    }

    const id = editId || ((name ? normalizeSearchStr(name).replace(/[^a-z0-9]+/g, '-') : `titan-${element.toLowerCase()}`) + '-' + Date.now().toString(36));
    const record = {
        id,
        is14Star,
        stars: is14Star ? 14 : null,
        isRare: reflectElement !== 'none',
        name: name || (reflectElement !== 'none' ? `ไททัน ${element} (สะท้อน ${reflectElement})` : `ไททันพิเศษ ${element}`),
        element,
        reflectElement,
        image,
        skillName,
        skillDesc,
        tacticalHint,
        mechanicRule
    };

    const idx = specialTitansList.findIndex(t => t.id === id);
    if (idx !== -1) {
        specialTitansList[idx] = record;
    } else {
        specialTitansList.push(record);
    }

    saveSpecialTitansData();
    titanBuilderState.selectedTitanId = id;
    saveTitanBuilderState();
    closeTitanFormModal();
    renderTitanCommandCenter();
}

function deleteCurrentSpecialTitan() {
    const editId = document.getElementById('tfEditId').value.trim();
    if (!editId) return;
    if (!confirm('ต้องการลบไททันพิเศษตัวนี้ออกจากคลังใช่หรือไม่?')) return;

    specialTitansList = specialTitansList.filter(t => t.id !== editId);
    try {
        const deleted = new Set(JSON.parse(localStorage.getItem(SPECIAL_TITANS_STORAGE_KEY + '_deleted') || '[]'));
        deleted.add(editId);
        localStorage.setItem(SPECIAL_TITANS_STORAGE_KEY + '_deleted', JSON.stringify([...deleted]));
    } catch (e) {}

    saveSpecialTitansData();
    if (titanBuilderState.selectedTitanId === editId) {
        titanBuilderState.selectedTitanId = 'general';
        saveTitanBuilderState();
    }
    closeTitanFormModal();
    renderTitanCommandCenter();
}

function exportSpecialTitansJson() {
    const code = `const DEFAULT_SPECIAL_TITANS = ${JSON.stringify(specialTitansList, null, 4)};\n`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(() => {
            alert('คัดลอกโค้ดข้อมูลไททันพิเศษทั้งหมดไปยัง Clipboard แล้ว! สามารถนำไปวางทับในไฟล์ website/titans_db.js ได้เลยครับ');
        }).catch(() => {
            prompt('คัดลอกโค้ดด้านล่างสำหรับไฟล์ titans_db.js:', code);
        });
    } else {
        prompt('คัดลอกโค้ดด้านล่างสำหรับไฟล์ titans_db.js:', code);
    }
}

// =========================================================================
// TAB 4: TEAM BUILDER & SYNERGY ANALYZER (6 CORE + 4 RESERVE TEAMS)
// =========================================================================
const WAR_TEAMS_STORAGE_KEY = 'mythwars_war_teams_v1';
const CORE_WAR_TEAM_COUNT = 6;
const TOTAL_WAR_TEAMS = 10;

let enemyTankElement = 'all';
let enemyDefenseTeam = [null, null, null, null, null]; // names from BASE_HEROES_DATA
let warTeams = Array.from({ length: TOTAL_WAR_TEAMS }, () => [null, null, null, null, null]);
let warTeamMeta = Array.from({ length: TOTAL_WAR_TEAMS }, (_, i) => ({
    name: i < CORE_WAR_TEAM_COUNT ? `ทีมหลัก ${i + 1}` : `สำรอง ${i + 1}`,
    note: ''
}));
let activeWarTeamIdx = 0;

function isReserveTeam(idx) {
    return idx >= CORE_WAR_TEAM_COUNT;
}

function saveWarTeamsState() {
    try {
        localStorage.setItem(WAR_TEAMS_STORAGE_KEY, JSON.stringify({ warTeams, warTeamMeta }));
    } catch (e) {}
}

function loadWarTeamsState() {
    try {
        const raw = localStorage.getItem(WAR_TEAMS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.warTeams)) {
            for (let i = 0; i < TOTAL_WAR_TEAMS; i++) {
                if (Array.isArray(parsed.warTeams[i]) && parsed.warTeams[i].length === 5) {
                    warTeams[i] = parsed.warTeams[i].map(id =>
                        (id && MY_ROSTER_DATA.some(r => r.id === id)) ? id : null
                    );
                }
            }
        }
        if (parsed && Array.isArray(parsed.warTeamMeta)) {
            for (let i = 0; i < TOTAL_WAR_TEAMS; i++) {
                if (parsed.warTeamMeta[i] && typeof parsed.warTeamMeta[i] === 'object') {
                    warTeamMeta[i] = {
                        name: String(parsed.warTeamMeta[i].name || (i < CORE_WAR_TEAM_COUNT ? `ทีมหลัก ${i + 1}` : `สำรอง ${i + 1}`)),
                        note: String(parsed.warTeamMeta[i].note || '')
                    };
                }
            }
        }
    } catch (e) {}
}

function selectEnemyTankElement(elm, btnEl) {
    enemyTankElement = elm;
    if (btnEl) {
        btnEl.parentElement.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btnEl.classList.add('active');
    }
    const counterElm = ELEMENT_META[elm]?.counterBy || 'all';
    document.getElementById('warPickerElmFilter').value = counterElm;
    renderWarBuilder();
}

function findWhichCoreTeamUsesHero(rosterId, excludeIdx = -1) {
    for (let t = 0; t < CORE_WAR_TEAM_COUNT; t++) {
        if (t !== excludeIdx && warTeams[t].includes(rosterId)) return t;
    }
    return -1;
}

function findHeroLockConflict(rosterId, targetTeamIdx = activeWarTeamIdx) {
    if (warTeams[targetTeamIdx] && warTeams[targetTeamIdx].includes(rosterId)) {
        return { locked: true, sameTeam: true, teamIdx: targetTeamIdx };
    }
    const coreIdx = findWhichCoreTeamUsesHero(rosterId, targetTeamIdx);
    if (!isReserveTeam(targetTeamIdx)) {
        if (coreIdx !== -1) return { locked: true, sameTeam: false, teamIdx: coreIdx };
        return { locked: false, warnCoreTeamIdx: -1 };
    }
    // Reserve teams (7-10) are NOT blocked by Core teams, only warned
    return { locked: false, warnCoreTeamIdx: coreIdx };
}

function analyzeEnemyThreats(chosenEnemies) {
    const reflectedElms = new Map(); // element -> [heroNames]
    const ailmentReflectors = [];
    const fastPunishers = [];

    chosenEnemies.forEach(e => {
        const txt = [...(e.special_description || []), ...(e.ss_description || [])].join(' ');
        // Check HERO_INSIGHTS_DB for updated/SS reflect info (e.g., Aengus Mac Og reflects Fire)
        if (typeof getHeroInsight === 'function') {
            const ins = getHeroInsight(e.name, 'base').data;
            if (ins && Array.isArray(ins.reflectsElements)) {
                ins.reflectsElements.forEach(elm => {
                    if (!reflectedElms.has(elm)) reflectedElms.set(elm, []);
                    if (!reflectedElms.get(elm).includes(e.name)) reflectedElms.get(elm).push(e.name);
                });
            }
        }
        // Scan base skill text for elemental reflect
        if (/reflect/i.test(txt)) {
            ['Fire', 'Nature', 'Ice', 'Dark', 'Holy'].forEach(elm => {
                const rx = new RegExp(`reflect[^.]*\\b${elm}\\b`, 'i');
                if (rx.test(txt)) {
                    if (!reflectedElms.has(elm)) reflectedElms.set(elm, []);
                    if (!reflectedElms.get(elm).includes(e.name)) reflectedElms.get(elm).push(e.name);
                }
            });
            if (/reflect\s+(a\s+)?condition|reflect[^.]*status\s+ailment/i.test(txt)) {
                ailmentReflectors.push(e.name);
            }
        }
        if (/fast\s+or\s+higher|fast\s+mana\s+speed/i.test(txt)) {
            fastPunishers.push(e.name);
        }
    });

    return { reflectedElms, ailmentReflectors, fastPunishers };
}

function renderWarBuilder() {
    // 1. Render Enemy Defense 5 Slots
    const enemyGrid = document.getElementById('enemyTeamSlotsGrid');
    const posisiLabels = ['Wing ซ้าย', 'Flank ซ้าย', '🎯 TANK ศัตรู', 'Flank ขวา', 'Wing ขวา'];
    enemyGrid.innerHTML = enemyDefenseTeam.map((heroName, idx) => {
        const h = heroName ? lookupBaseHero(heroName) : null;
        if (!h) {
            return `
                <div class="hero-slot-card" style="min-height:130px; border-color:rgba(255,71,87,0.35);" onclick="promptPickEnemyHero(${idx})">
                    <div style="font-size:0.72rem; color:#fca5a5; font-weight:700;">${posisiLabels[idx]}</div>
                    <div style="font-size:1.4rem; margin:6px 0;">➕</div>
                    <div style="font-size:0.72rem; color:var(--text-muted);">เลือกฮีโร่ศัตรู (จาก ${BASE_HEROES_DATA.length} ตัว)</div>
                </div>
            `;
        }
        return `
            <div class="hero-slot-card filled" style="min-height:130px; border-color:#ff4757;" onclick="openBaseHeroModal('${encodeURIComponent(h.name)}')">
                <button class="slot-remove-btn" onclick="event.stopPropagation(); enemyDefenseTeam[${idx}]=null; renderWarBuilder();">×</button>
                <div style="font-size:0.68rem; color:#fca5a5; font-weight:700;">${posisiLabels[idx]}</div>
                ${h.thumb ? `<img src="thumbs/${h.thumb}" class="slot-thumb" style="width:54px;height:54px;border-color:#ff4757;">` : ''}
                <div style="font-weight:800; font-size:0.8rem; margin-top:4px;">${h.element_emoji} ${h.name}</div>
                <div style="font-size:0.68rem; color:var(--text-muted);">${(h.roles || []).join(', ') || h.mana_speed}</div>
            </div>
        `;
    }).join('');

    // Summarize enemy threats & hidden traps
    const chosenEnemies = enemyDefenseTeam.map(n => lookupBaseHero(n)).filter(Boolean);
    const threatEl = document.getElementById('enemyThreatSummary');
    const enemyThreats = analyzeEnemyThreats(chosenEnemies);

    if (chosenEnemies.length > 0) {
        const enemyRoles = [...new Set(chosenEnemies.flatMap(e => e.roles || []))];
        const countersNeeded = [];
        if (enemyRoles.includes('Minion')) countersNeeded.push('ควรมีตัวทำลาย/ขโมย Minion');
        if (enemyRoles.includes('Def Down') || enemyRoles.includes('Mana Control')) countersNeeded.push('ควรมีตัว Cleanse ล้างสถานะให้ทีม');
        if (enemyRoles.includes('Atk Up')) countersNeeded.push('ควรมีตัว Dispel ลบบัฟศัตรู');

        const trapAlerts = [];
        enemyThreats.reflectedElms.forEach((names, elm) => {
            const em = ELEMENT_META[elm] || {};
            trapAlerts.push(`🚨 <b>กับดักสะท้อนธาตุ ${em.emoji || ''} ${elm}:</b> ${names.join(', ')} — หลีกเลี่ยงการจัดทีมบุกธาตุ ${elm} หลายตัว (หรือใช้ทีมสำรองที่มี Dispel / Buff Blocker)`);
        });
        if (enemyThreats.ailmentReflectors.length) {
            trapAlerts.push(`🪞 <b>สะท้อนสถานะผิดปกติ:</b> ${enemyThreats.ailmentReflectors.join(', ')} — ระวังสกิลยิงดีบัฟใส่แล้วเด้งกลับ`);
        }
        if (enemyThreats.fastPunishers.length) {
            trapAlerts.push(`⚡ <b>ลงโทษสปีด Fast:</b> ${enemyThreats.fastPunishers.join(', ')} — อย่านำตัว Fast/Very Fast ลงเยอะเกินไป`);
        }

        threatEl.innerHTML = `
            <div>⚠️ <b>วิเคราะห์ทีมศัตรู:</b> มีสกิล [${enemyRoles.join(', ') || 'โจมตีทั่วไป'}] ${countersNeeded.length ? '➔ <b>คำแนะนำแก้ทาง:</b> ' + countersNeeded.join(' • ') : ''}</div>
            ${trapAlerts.length ? `<div style="margin-top:6px; padding:8px 10px; border-radius:8px; background:rgba(239,68,68,0.14); border:1px solid rgba(239,68,68,0.5); color:#fecaca; display:flex; flex-direction:column; gap:4px;">${trapAlerts.join('<br>')}</div>` : ''}
        `;
    } else if (enemyTankElement === 'all') {
        threatEl.innerHTML = `💡 <b>โหมดทีมทั่วไป (ไม่สนใจแทงค์):</b> ไม่จำกัดสีแทงค์ศัตรู — เลือกจัดทีมอิสระตาม Skill Synergy หรือ Color Stack ที่ต้องการ`;
    } else {
        const counterElm = ELEMENT_META[enemyTankElement].counterBy;
        threatEl.innerHTML = `💡 <b>กลยุทธ์ 3-1-1:</b> แทงค์ศัตรูเป็นธาตุ <b>${ELEMENT_META[enemyTankElement].emoji} ${enemyTankElement}</b> ➔ แนะนำจัดตัวชนะทางธาตุ <b>${ELEMENT_META[counterElm].emoji} ${counterElm} อย่างน้อย 3 ตัว</b> เพื่อเจาะแทงค์ให้แตกเร็วที่สุด`;
    }

    // 2. Render 10 Team Tabs (6 Core Raid/War + 4 Special Reserve)
    const tabsBar = document.getElementById('warTeamTabsBar');
    const renderTabBtn = (idx) => {
        const team = warTeams[idx];
        const filledCount = team.filter(Boolean).length;
        const teamPower = team.reduce((sum, id) => {
            const r = MY_ROSTER_DATA.find(x => x.id === id);
            return sum + (r ? r.nowPower : 0);
        }, 0);
        const reserveCls = isReserveTeam(idx) ? 'reserve-tab' : '';
        const icon = isReserveTeam(idx) ? '🛡️' : '🚩';
        const label = warTeamMeta[idx]?.name || (isReserveTeam(idx) ? `สำรอง ${idx + 1}` : `ทีมหลัก ${idx + 1}`);
        return `
            <button class="war-team-tab ${reserveCls} ${idx === activeWarTeamIdx ? 'active' : ''}" onclick="activeWarTeamIdx=${idx}; renderWarBuilder();">
                ${icon} ${label} (${filledCount}/5)${teamPower > 0 ? ` • ⚡${teamPower}` : ''}
            </button>
        `;
    };
    tabsBar.innerHTML = `
        <div class="war-tabs-group-label">⚔️ ทีมหลัก 1–6 (ใช้ Raid ทุกวัน &amp; War มาตรฐาน — ล็อกตัวไม่ซ้ำ ID)</div>
        ${[0, 1, 2, 3, 4, 5].map(renderTabBtn).join('')}
        <div class="war-tabs-group-label" style="color:#d8b4fe;">🛡️ ทีมสำรอง 7–10 (รับมือทีมศัตรูลักษณะพิเศษใน War — หยิบตัวซ้ำจากทีมหลักมาปรับแก้ทางได้)</div>
        ${[6, 7, 8, 9].map(renderTabBtn).join('')}
    `;

    const activeMeta = warTeamMeta[activeWarTeamIdx] || { name: `ทีม ${activeWarTeamIdx + 1}`, note: '' };
    document.getElementById('activeTeamAnalyzeLabel').textContent = activeMeta.name;
    const typeBadge = document.getElementById('activeWarTeamTypeBadge');
    typeBadge.textContent = isReserveTeam(activeWarTeamIdx) ? '🛡️ ทีมสำรองพิเศษ' : '⚔️ ทีมหลัก Raid/War';
    typeBadge.className = isReserveTeam(activeWarTeamIdx) ? 'r-pill r-pill-evo' : 'r-pill r-pill-now';
    document.getElementById('activeWarTeamNameInput').value = activeMeta.name;
    document.getElementById('activeWarTeamNoteInput').value = activeMeta.note || '';

    // 3. Render Active Team 5 Slots
    const activeTeam = warTeams[activeWarTeamIdx];
    const myGrid = document.getElementById('myWarTeamSlotsGrid');
    myGrid.innerHTML = activeTeam.map((rosterId, slotIdx) => {
        const r = rosterId ? MY_ROSTER_DATA.find(x => x.id === rosterId) : null;
        if (!r) {
            return `
                <div class="hero-slot-card" onclick="openHeroPickerModal('war', ${slotIdx})">
                    <div style="font-size:0.72rem; color:var(--text-muted);">ช่องที่ ${slotIdx + 1}</div>
                    <div style="font-size:1.6rem; margin:10px 0; color:#3b82f6;">➕</div>
                    <div style="font-size:0.74rem; color:var(--text-muted);">คลิกเลือกรูปฮีโร่ หรือจิ้มจากตาราง</div>
                </div>
            `;
        }
        const base = lookupBaseHero(r);
        const elm = ELEMENT_META[r.element] || ELEMENT_META.Fire;
        const thumbFile = base ? ((r.isSoulSwap && base.ss_thumb) ? base.ss_thumb : base.thumb) : null;
        const coreDupIdx = isReserveTeam(activeWarTeamIdx) ? findWhichCoreTeamUsesHero(r.id) : -1;
        return `
            <div class="hero-slot-card filled" onclick="openRosterInstanceModal('${r.id}')">
                <button class="slot-remove-btn" onclick="event.stopPropagation(); removeHeroFromActiveWarTeam(${slotIdx});">×</button>
                <div style="font-size:0.68rem; color:#93c5fd; font-weight:700;">${r.id} • Evo ${r.evolve}</div>
                ${thumbFile ? `<img src="thumbs/${thumbFile}" class="slot-thumb">` : `<div style="font-size:2rem; margin:10px 0;">${elm.emoji}</div>`}
                <div style="font-weight:800; font-size:0.84rem; margin-top:6px; color:#fff;">${elm.emoji} ${r.name}</div>
                <div style="font-size:0.75rem; color:#f1c40f; font-weight:700;">⚡ Now: ${r.nowPower}</div>
                <div style="font-size:0.68rem; color:var(--text-muted);">${r.speed} • ${r.heroClass}</div>
                ${coreDupIdx !== -1 ? `<div class="r-pill r-pill-evo" style="margin-top:4px; font-size:0.64rem;">🔄 ซ้ำทีมหลัก ${coreDupIdx + 1}</div>` : ''}
            </div>
        `;
    }).join('');

    renderWarRosterPicker();
    renderWarSynergyReport(enemyThreats);
    renderAllSixTeamsOverview();
}

function promptPickEnemyHero(slotIdx) {
    openHeroPickerModal('enemy', slotIdx);
}

function addHeroToActiveWarTeam(rosterId) {
    const conflict = findHeroLockConflict(rosterId, activeWarTeamIdx);
    if (conflict.locked) {
        const msg = conflict.sameTeam
            ? `ฮีโร่รหัส ${rosterId} อยู่ในทีมนี้อยู่แล้ว`
            : `ฮีโร่รหัส ${rosterId} ถูกใช้ไปแล้วใน "ทีมหลัก ${conflict.teamIdx + 1}" (กฎ War 6 ทีมหลัก ห้ามใช้ตัวรหัสเดียวกันซ้ำ — แต่สามารถใส่ในทีมสำรอง 7–10 ได้)`;
        alert(msg);
        return;
    }
    const activeTeam = warTeams[activeWarTeamIdx];
    const emptyIdx = activeTeam.findIndex(x => x === null);
    if (emptyIdx === -1) {
        alert(`ทีมนี้มีครบ 5 ตัวแล้ว กรุณากด × ลบตัวเดิมออกก่อน หรือสลับไปจัดทีมอื่นครับ`);
        return;
    }
    activeTeam[emptyIdx] = rosterId;
    saveWarTeamsState();
    renderWarBuilder();
}

function removeHeroFromActiveWarTeam(slotIdx) {
    warTeams[activeWarTeamIdx][slotIdx] = null;
    saveWarTeamsState();
    renderWarBuilder();
}

function clearActiveWarTeam() {
    warTeams[activeWarTeamIdx] = [null, null, null, null, null];
    saveWarTeamsState();
    renderWarBuilder();
}

function clearEnemyTeam() {
    enemyDefenseTeam = [null, null, null, null, null];
    renderWarBuilder();
}

function autoSuggest311ForActiveTeam() {
    // Clear current team slots first so we can pick cleanly
    warTeams[activeWarTeamIdx] = [null, null, null, null, null];

    const chosenEnemies = enemyDefenseTeam.map(n => lookupBaseHero(n)).filter(Boolean);
    const enemyThreats = analyzeEnemyThreats(chosenEnemies);

    // Core teams (1-6) cannot reuse IDs from other core teams; Reserve teams (7-10) can pick from full roster
    const available = MY_ROSTER_DATA
        .filter(r => isReserveTeam(activeWarTeamIdx) || findWhichCoreTeamUsesHero(r.id, activeWarTeamIdx) === -1)
        .filter(r => !enemyThreats.reflectedElms.has(r.element)) // Avoid elements reflected by enemy!
        .sort((a, b) => (b.nowPower || 0) - (a.nowPower || 0));

    if (enemyTankElement === 'all') {
        const pickedIds = new Set();
        const pickRole = (role) => {
            const found = available.find(r => {
                if (pickedIds.has(r.id)) return false;
                const base = lookupBaseHero(r);
                return base && (base.roles || []).includes(role);
            });
            if (found) pickedIds.add(found.id);
        };
        pickRole('Heal');
        pickRole('Def Down');
        pickRole('Dispel');
        for (const r of available) {
            if (pickedIds.size >= 5) break;
            pickedIds.add(r.id);
        }
        const finalTeam = [...pickedIds].slice(0, 5);
        while (finalTeam.length < 5) finalTeam.push(null);
        warTeams[activeWarTeamIdx] = finalTeam;
        saveWarTeamsState();
        renderWarBuilder();
        return;
    }

    const counterElm = ELEMENT_META[enemyTankElement].counterBy;

    // Pick 3 strongest of counterElm (if not reflected)
    const main3 = available.filter(r => r.element === counterElm).slice(0, 3);
    const pickedIds = new Set(main3.map(r => r.id));

    // Pick 1 healer/cleanser from other elements + 1 strong support/damage from another element (3-1-1)
    const usedElms = new Set([counterElm]);
    const support1 = available.find(r => {
        if (pickedIds.has(r.id) || usedElms.has(r.element)) return false;
        const base = lookupBaseHero(r);
        return base && (base.roles || []).includes('Heal');
    }) || available.find(r => !pickedIds.has(r.id) && !usedElms.has(r.element));

    if (support1) {
        pickedIds.add(support1.id);
        usedElms.add(support1.element);
    }

    const support2 = available.find(r => !pickedIds.has(r.id) && !usedElms.has(r.element))
                  || available.find(r => !pickedIds.has(r.id));
    if (support2) pickedIds.add(support2.id);

    const finalTeam = [...pickedIds].slice(0, 5);
    while (finalTeam.length < 5) finalTeam.push(null);
    warTeams[activeWarTeamIdx] = finalTeam;
    saveWarTeamsState();
    renderWarBuilder();
}

function renderWarRosterPicker() {
    const elmFilter = document.getElementById('warPickerElmFilter').value;
    const q = (document.getElementById('warPickerSearch').value || '').trim();

    const list = MY_ROSTER_DATA.filter(r => {
        if (elmFilter !== 'all' && r.element !== elmFilter) return false;
        if (q) {
            const score = Math.max(
                fuzzyScore(q, r.name),
                fuzzyScore(q, r.id),
                fuzzyScore(q, r.heroClass || '')
            );
            if (score === 0) return false;
        }
        return true;
    }).sort((a, b) => {
        if (q) {
            const sa = Math.max(fuzzyScore(q, a.name), fuzzyScore(q, a.id));
            const sb = Math.max(fuzzyScore(q, b.name), fuzzyScore(q, b.id));
            if (sb !== sa) return sb - sa;
        }
        return (b.nowPower || 0) - (a.nowPower || 0);
    });

    document.getElementById('warRosterPickerList').innerHTML = `
        <table class="roster-table">
            <thead>
                <tr>
                    <th>สถานะใน War</th>
                    <th>ID</th>
                    <th>ธาตุ</th>
                    <th>ชื่อฮีโร่ (แยกตัวซ้ำ)</th>
                    <th>Now Power</th>
                    <th>Speed</th>
                    <th>Evo / LB</th>
                    <th>บทบาทสกิล</th>
                </tr>
            </thead>
            <tbody>
                ${list.map(r => {
                    const conflict = findHeroLockConflict(r.id, activeWarTeamIdx);
                    const isLocked = conflict.locked;
                    const warnCore = !isLocked && conflict.warnCoreTeamIdx !== -1;
                    const elm = ELEMENT_META[r.element] || ELEMENT_META.Fire;
                    const base = lookupBaseHero(r);
                    const roles = base && base.roles ? base.roles.join(', ') : '—';

                    return `
                        <tr style="${isLocked ? 'opacity:0.45; background:rgba(0,0,0,0.3);' : ''}" onclick="addHeroToActiveWarTeam('${r.id}')">
                            <td>
                                ${isLocked
                                    ? `<span class="r-pill r-pill-lv85">🔒 ${conflict.sameTeam ? 'อยู่ในทีมนี้แล้ว' : `ลงทีมหลัก ${conflict.teamIdx + 1} แล้ว`}</span>`
                                    : (warnCore
                                        ? `<span class="r-pill r-pill-evo">🔄 ซ้ำทีมหลัก ${conflict.warnCoreTeamIdx + 1} (ใส่สำรองได้)</span>`
                                        : `<span class="r-pill r-pill-status">➕ ว่าง (ใส่ ${warTeamMeta[activeWarTeamIdx].name})</span>`)}
                            </td>
                            <td><b>${r.id}</b></td>
                            <td style="color:${elm.color}; font-weight:700;">${elm.emoji} ${r.element}</td>
                            <td><b>${r.name}</b></td>
                            <td><span class="r-pill r-pill-now">⚡ ${r.nowPower}</span></td>
                            <td>${r.speed}</td>
                            <td>Evo ${r.evolve} ${String(r.level) === '85' ? '• LB 85' : ''}</td>
                            <td style="font-size:0.76rem; color:#93c5fd;">${roles}</td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
}

function renderWarSynergyReport(enemyThreats = null) {
    const activeTeam = warTeams[activeWarTeamIdx].map(id => MY_ROSTER_DATA.find(x => x.id === id)).filter(Boolean);
    const totalPower = activeTeam.reduce((s, r) => s + (r.nowPower || 0), 0);

    // Element distribution (e.g. 3-1-1)
    const elmCounts = {};
    activeTeam.forEach(r => { elmCounts[r.element] = (elmCounts[r.element] || 0) + 1; });
    const pattern = Object.values(elmCounts).sort((a, b) => b - a).join('-') || 'ยังไม่ได้เลือก';
    const counterElm = ELEMENT_META[enemyTankElement]?.counterBy || null;
    const counterCount = counterElm ? (elmCounts[counterElm] || 0) : 0;

    // Cross-check active team against enemy traps (e.g., Aengus Mac Og reflects Fire)
    const activeTraps = [];
    if (enemyThreats && activeTeam.length > 0) {
        enemyThreats.reflectedElms.forEach((names, elm) => {
            const cnt = elmCounts[elm] || 0;
            if (cnt > 0) {
                const em = ELEMENT_META[elm] || {};
                activeTraps.push(`🚨 <b>อันตราย! ทีมนี้มีตัวธาตุ ${em.emoji || ''} ${elm} ${cnt} ตัว</b> — ศัตรู (${names.join(', ')}) สะท้อน ${elm} เสี่ยงแพ้ทางสูง!`);
            }
        });
        if (enemyThreats.fastPunishers.length > 0) {
            const fastCount = activeTeam.filter(r => (r.speed || '').toLowerCase().includes('fast')).length;
            if (fastCount >= 3) {
                activeTraps.push(`⚡ <b>ระวัง ${enemyThreats.fastPunishers.join(', ')}:</b> ทีมคุณมีตัวสปีด Fast/Very Fast ${fastCount} ตัว จะโดนยิงเพิ่มฮิต!`);
            }
        }
    }

    // Collect roles
    const teamRoles = new Set();
    activeTeam.forEach(r => {
        const base = lookupBaseHero(r);
        if (base && base.roles) base.roles.forEach(role => teamRoles.add(role));
    });

    const evo4Heroes = activeTeam.filter(r => r.evolve === 4);
    const lb85Heroes = activeTeam.filter(r => String(r.level) === '85');

    const roleChecks = [
        { key: 'Heal',         label: '💚 ตัวฮีล / ฟื้นฟู HP (Healer)' },
        { key: 'Def Down',     label: '🛡️ ลดเกราะศัตรู (Def Down)' },
        { key: 'EDD',          label: '🔥 ลดเกราะธาตุ (Elemental Def Down)' },
        { key: 'Atk Up',       label: '⚔️ บัฟเพิ่มพลังโจมตี (Attack Up)' },
        { key: 'Dispel',       label: '✨ ลบบัฟศัตรู / ลบ Taunt (Dispel)' },
        { key: 'Cleanse',      label: '💧 ล้างสถานะผิดปกติให้ทีม (Cleanse)' },
        { key: 'Mana Control', label: '🚫 ตัดมานา / ใบ้ศัตรู (Mana Control)' }
    ];

    document.getElementById('warSynergyReport').innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">
            <div class="roster-stat-card">
                <div class="roster-stat-label">พลังรวมทีมนี้ (Now Power)</div>
                <div class="roster-stat-val" style="color:#f1c40f;">⚡ ${totalPower.toLocaleString()}</div>
            </div>
            <div class="roster-stat-card">
                <div class="roster-stat-label">รูปแบบการเรียงสี (Color Stack)</div>
                <div class="roster-stat-val" style="color:#60a5fa;">${pattern}</div>
            </div>
        </div>

        ${activeTraps.length ? `
            <div style="font-size:0.82rem; padding:10px; border-radius:8px; margin-bottom:12px; background:rgba(239,68,68,0.16); border:1px solid #ef4444; color:#fecaca;">
                ${activeTraps.join('<br>')}
            </div>` : ''}

        <div style="font-size:0.82rem; padding:10px; border-radius:8px; margin-bottom:12px; background:${enemyTankElement === 'all' ? 'rgba(59,130,246,0.1)' : (counterCount >= 3 ? 'rgba(46,213,115,0.1)' : 'rgba(241,196,15,0.1)')}; border:1px solid ${enemyTankElement === 'all' ? '#3b82f6' : (counterCount >= 3 ? '#2ed573' : '#f1c40f')};">
            ${enemyTankElement === 'all'
                ? `⚔️ <b>โหมดทีมทั่วไป (ไม่สนใจแทงค์):</b> เน้นความสมดุลของ Role และพลังรวมทีม (Color Stack: ${pattern})`
                : (counterCount >= 3
                    ? `✅ <b>ชนะทางแทงค์ (${enemyTankElement}):</b> มีตัวธาตุ ${counterElm} ครบ <b>${counterCount} ตัว</b> เจาะแทงค์ศัตรูได้รุนแรงตามสูตร 3-1-1`
                    : `ℹ️ <b>ชนะทางแทงค์ (${enemyTankElement}):</b> ตอนนี้มีธาตุ ${counterElm} ${counterCount} ตัว (แนะนำ 3 ตัวขึ้นไป หรือเน้นจัดตาม Skill Synergy)`)}
        </div>

        <div style="font-size:0.8rem; color:#cbd5e1; margin-bottom:12px;">
            • <b>โบนัส Evo 4 (Mana Regen +5%):</b> ${evo4Heroes.length} ตัว ${evo4Heroes.length ? `(${evo4Heroes.map(r => r.name).join(', ')})` : ''}<br>
            • <b>โบนัส Limit Break (Lv.85 Initial Mana):</b> ${lb85Heroes.length} ตัว
        </div>

        <div style="font-size:0.84rem; font-weight:700; margin-bottom:8px;">เช็กความครอบคลุมของสกิลในทีม:</div>
        ${roleChecks.map(rc => {
            const has = teamRoles.has(rc.key);
            return `
                <div class="check-item ${has ? 'ok' : 'missing'}">
                    <span>${rc.label}</span>
                    <b>${has ? '✅ มีแล้ว' : '⚪ ยังไม่มี'}</b>
                </div>
            `;
        }).join('')}
    `;
}

function renderAllSixTeamsOverview() {
    let coreUsed = 0;
    const renderItem = (team, idx) => {
        const members = team.map(id => MY_ROSTER_DATA.find(x => x.id === id)).filter(Boolean);
        if (!isReserveTeam(idx)) coreUsed += members.length;
        const pwr = members.reduce((s, r) => s + r.nowPower, 0);
        const meta = warTeamMeta[idx] || { name: `ทีม ${idx + 1}`, note: '' };
        const borderCol = idx === activeWarTeamIdx
            ? (isReserveTeam(idx) ? '#c084fc' : '#f1c40f')
            : (isReserveTeam(idx) ? 'rgba(165,94,234,0.35)' : 'var(--border-default)');
        return `
            <div style="background:var(--bg-card); border:1px solid ${borderCol}; border-radius:8px; padding:8px 10px; cursor:pointer;" onclick="activeWarTeamIdx=${idx}; renderWarBuilder();">
                <div style="display:flex; justify-content:space-between; font-weight:700; color:${isReserveTeam(idx) ? '#d8b4fe' : '#fff'};">
                    <span>${isReserveTeam(idx) ? '🛡️' : '🚩'} ${meta.name} (${members.length}/5)</span>
                    <span style="color:#f1c40f;">⚡ ${pwr.toLocaleString()}</span>
                </div>
                ${meta.note ? `<div style="color:#93c5fd; font-size:0.72rem; margin-top:2px;">📝 ${meta.note}</div>` : ''}
                <div style="color:var(--text-muted); font-size:0.75rem; margin-top:4px;">
                    ${members.length > 0 ? members.map(m => `${ELEMENT_META[m.element].emoji}${m.name}`).join(' • ') : 'ยังไม่ได้จัดตัวละคร'}
                </div>
            </div>
        `;
    };

    const html = [
        `<div style="font-size:0.74rem; font-weight:700; color:var(--text-muted);">⚔️ ทีมหลัก 1–6 (Raid ทุกวัน &amp; War):</div>`,
        ...[0, 1, 2, 3, 4, 5].map(i => renderItem(warTeams[i], i)),
        `<div style="font-size:0.74rem; font-weight:700; color:#d8b4fe; margin-top:6px;">🛡️ ทีมสำรอง 7–10 (รับมือทีมพิเศษใน War):</div>`,
        ...[6, 7, 8, 9].map(i => renderItem(warTeams[i], i))
    ].join('');

    document.getElementById('usedWarHeroesCount').textContent = coreUsed;
    document.getElementById('allSixTeamsOverview').innerHTML = html;
}

// =========================================================================
// VISUAL HERO PICKER MODAL (Tab 3 Titan 3-Teams & Tab 4 Enemy/War + Fuzzy Search)
// =========================================================================
let pickerState = {
    mode: 'enemy', // 'enemy' | 'war' | 'titan'
    slotIdx: 0,
    titanTeamIdx: 0,
    elmFilter: 'all',
    roleFilter: 'all',
    searchQuery: ''
};

function openHeroPickerModal(mode, slotIdx, titanTeamIdx = 0) {
    pickerState.mode = mode;
    pickerState.slotIdx = slotIdx;
    pickerState.titanTeamIdx = Number(titanTeamIdx) || 0;
    pickerState.roleFilter = 'all';
    pickerState.searchQuery = '';

    const titleEl = document.getElementById('pickerModalTitle');
    if (mode === 'enemy') {
        const posisiLabels = ['Wing ซ้าย', 'Flank ซ้าย', '🎯 TANK ศัตรู', 'Flank ขวา', 'Wing ขวา'];
        titleEl.textContent = `🎯 เลือกฮีโร่ศัตรู — ช่อง ${posisiLabels[slotIdx] || (slotIdx + 1)}`;
        pickerState.elmFilter = (slotIdx === 2 && enemyTankElement !== 'all') ? enemyTankElement : 'all';
    } else if (mode === 'war') {
        titleEl.textContent = `⚔️ เลือกฮีโร่เข้าทีม War (ทีม ${activeWarTeamIdx + 1} • ช่องที่ ${slotIdx + 1})`;
        pickerState.elmFilter = ELEMENT_META[enemyTankElement]?.counterBy || 'all';
    } else if (mode === 'titan') {
        const cfg = getActiveTitanConfig();
        const tLabel = pickerState.titanTeamIdx === 2
            ? 'ทีม 3 (ปกติใช้ตอนเลือดไททัน < 50%)'
            : `ทีม ${pickerState.titanTeamIdx + 1}`;
        titleEl.textContent = `🐉 เลือกฮีโร่ตีไททัน (${cfg.name}) — ${tLabel} • ช่องที่ ${slotIdx + 1}`;
        pickerState.elmFilter = cfg.mechanicRule === 'debuff_counter'
            ? 'all'
            : (ELEMENT_META[cfg.element]?.counterBy || 'all');
    } else if (mode === 'ref_titan') {
        titleEl.textContent = `🔄 เลือกฮีโร่ใส่ "ทีมตัวอย่าง" — ช่องที่ ${slotIdx + 1} (เลือกได้ทุกตัวในเกมแม้เราไม่มีในคลัง)`;
        pickerState.elmFilter = 'all';
    }

    document.querySelectorAll('#pickerElementBtns .filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.elm === pickerState.elmFilter);
    });
    document.getElementById('pickerRoleSelect').value = 'all';
    const searchInput = document.getElementById('pickerSearchInput');
    searchInput.value = '';
    syncSearchClearButtons();

    renderHeroPickerGrid();
    document.getElementById('heroPickerModal').classList.add('open');
    setTimeout(() => searchInput.focus(), 50);
}

function closeHeroPickerModal() {
    document.getElementById('heroPickerModal').classList.remove('open');
}

function renderHeroPickerGrid() {
    const grid = document.getElementById('pickerGrid');
    const countEl = document.getElementById('pickerResultCount');
    const q = pickerState.searchQuery;
    const elmFilter = pickerState.elmFilter;
    const roleFilter = pickerState.roleFilter;

    if (pickerState.mode === 'enemy' || pickerState.mode === 'ref_titan') {
        const sourcePool = pickerState.mode === 'ref_titan' ? getAllKnownHeroCatalog() : BASE_HEROES_DATA;
        const scored = sourcePool.map(h => {
            if (elmFilter !== 'all' && h.element !== elmFilter) return null;
            if (roleFilter !== 'all' && !(h.roles || []).includes(roleFilter)) return null;
            let score = 1;
            if (q) {
                score = Math.max(
                    fuzzyScore(q, h.name),
                    fuzzyScore(q, h.special_skill || ''),
                    fuzzyScore(q, h.title || '')
                );
                if (score === 0) return null;
            }
            return { item: h, score };
        }).filter(Boolean);

        scored.sort((a, b) => {
            if (q && b.score !== a.score) return b.score - a.score;
            return (b.item.max_power || 0) - (a.item.max_power || 0) || a.item.name.localeCompare(b.item.name);
        });

        countEl.textContent = `พบ ${scored.length} ตัว`;
        if (scored.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-muted);">ไม่พบฮีโร่ที่ตรงกับเงื่อนไข ลองเปลี่ยนธาตุหรือพิมพ์คำค้นสั้นลง</div>`;
            return;
        }

        grid.innerHTML = scored.slice(0, 140).map(({ item: h }) => {
            const elm = ELEMENT_META[h.element] || ELEMENT_META.Fire;
            const safeName = h.name.replace(/'/g, "\\'");
            const thumbHtml = h.thumb
                ? `<img src="thumbs/${h.thumb}" alt="${h.name}" class="picker-thumb" loading="lazy">`
                : `<div style="font-size:2.4rem; opacity:0.5;">${elm.emoji}</div>`;
            const rolesStr = (h.roles && h.roles.length) ? h.roles.join(', ') : (h.class || '—');
            let topBadge = h.max_power ? `<div class="picker-top-badge">⚡ ${h.max_power}</div>` : '';
            if (pickerState.mode === 'ref_titan') {
                const owned = MY_ROSTER_DATA.some(r => normalizeSearchStr(r.baseName || r.name) === normalizeSearchStr(h.name));
                topBadge = owned
                    ? `<div class="picker-top-badge" style="color:#4ade80; border-color:#22c55e;">✅ เรามี</div>`
                    : `<div class="picker-top-badge" style="color:#fbbf24; border-color:#f59e0b;">🔄 ไม่มี</div>`;
            }
            return `
                <div class="picker-item" onclick="selectHeroFromPicker('${safeName}')">
                    <div class="picker-thumb-wrap">
                        ${thumbHtml}
                        <div class="picker-elm-badge">${elm.emoji}</div>
                        ${topBadge}
                        <div class="picker-speed-badge ${getSpeedClass(h.mana_speed)}">${h.mana_speed || 'Average'}</div>
                    </div>
                    <div class="picker-info">
                        <div class="picker-name">${h.name}</div>
                        <div class="picker-sub">${rolesStr}</div>
                    </div>
                </div>
            `;
        }).join('');
        return;
    }

    // Roster mode ('war' or 'titan')
    const scored = MY_ROSTER_DATA.map(r => {
        if (elmFilter !== 'all' && r.element !== elmFilter) return null;
        const base = lookupBaseHero(r);
        if (roleFilter !== 'all' && !(base && (base.roles || []).includes(roleFilter))) return null;
        let score = 1;
        if (q) {
            score = Math.max(
                fuzzyScore(q, r.name),
                fuzzyScore(q, r.id),
                fuzzyScore(q, r.heroClass || '')
            );
            if (score === 0) return null;
        }
        return { item: r, base, score };
    }).filter(Boolean);

    scored.sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        return (b.item.nowPower || 0) - (a.item.nowPower || 0);
    });

    countEl.textContent = `พบ ${scored.length} ตัวในคลัง`;
    if (scored.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-muted);">ไม่พบฮีโร่ในคลังที่ตรงกับเงื่อนไข</div>`;
        return;
    }

    grid.innerHTML = scored.slice(0, 120).map(({ item: r, base }) => {
        const elm = ELEMENT_META[r.element] || ELEMENT_META.Fire;
        const thumbFile = base ? ((r.isSoulSwap && base.ss_thumb) ? base.ss_thumb : base.thumb) : null;
        const thumbHtml = thumbFile
            ? `<img src="thumbs/${thumbFile}" alt="${r.name}" class="picker-thumb" loading="lazy">`
            : `<div style="font-size:2.4rem; opacity:0.5;">${elm.emoji}</div>`;

        let statusBadge = '';
        let extraClass = '';
        if (pickerState.mode === 'war') {
            const conflict = findHeroLockConflict(r.id, activeWarTeamIdx);
            if (conflict.locked) {
                extraClass = 'is-used';
                statusBadge = `<div class="picker-top-badge" style="color:#fca5a5; border-color:#ef4444;">🔒 ${conflict.sameTeam ? 'อยู่ในทีมนี้' : `ทีมหลัก ${conflict.teamIdx + 1}`}</div>`;
            } else if (conflict.warnCoreTeamIdx !== -1) {
                statusBadge = `<div class="picker-top-badge" style="color:#d8b4fe; border-color:#a855f7;">🔄 ทีมหลัก ${conflict.warnCoreTeamIdx + 1}</div>`;
            }
        } else if (pickerState.mode === 'titan') {
            const cfg = getActiveTitanConfig();
            const conflict = findTitanHeroLockConflict(r.id, pickerState.titanTeamIdx, pickerState.slotIdx);
            const traits = inspectHeroTitanTraits(r);
            if (conflict.locked) {
                extraClass = 'is-used';
                statusBadge = `<div class="picker-top-badge" style="color:#fca5a5; border-color:#ef4444;">🔒 ${conflict.sameTeam ? 'อยู่ในทีมนี้' : `ทีม ${conflict.otherTeamIdx + 1}`}</div>`;
            } else if (cfg.reflectElement !== 'none' && r.element === cfg.reflectElement) {
                extraClass = 'is-fatigue';
                statusBadge = `<div class="picker-top-badge" style="color:#fca5a5; border-color:#ef4444;">🪞 สะท้อน!</div>`;
            } else if (cfg.mechanicRule === 'debuff_counter' && traits.appliesDebuff) {
                extraClass = 'is-fatigue';
                statusBadge = `<div class="picker-top-badge" style="color:#fca5a5; border-color:#ef4444;">🚨 มีดีบัฟ</div>`;
            } else if (pickerState.titanTeamIdx === 2 && conflict.reusedFrom.length > 0) {
                statusBadge = `<div class="picker-top-badge" style="color:#d8b4fe; border-color:#a855f7;">🔄 ซ้ำทีม ${conflict.reusedFrom.join(',')}</div>`;
            }
        }

        const rolesStr = (base && base.roles && base.roles.length) ? base.roles.join(', ') : (r.heroClass || '—');
        return `
            <div class="picker-item ${extraClass}" onclick="selectHeroFromPicker('${r.id}')">
                <div class="picker-thumb-wrap">
                    ${thumbHtml}
                    <div class="picker-elm-badge">${elm.emoji}</div>
                    ${statusBadge || `<div class="picker-top-badge">⚡ ${r.nowPower}</div>`}
                    <div class="picker-speed-badge ${getSpeedClass(r.speed)}">${r.speed || 'Average'}</div>
                </div>
                <div class="picker-info">
                    <div class="picker-name">${r.name}</div>
                    <div class="picker-sub">${r.id} • Evo ${r.evolve} • ${rolesStr}</div>
                </div>
            </div>
        `;
    }).join('');
}

function selectHeroFromPicker(value) {
    if (pickerState.mode === 'enemy') {
        const found = lookupBaseHero(value);
        if (!found) return;
        enemyDefenseTeam[pickerState.slotIdx] = found.name;
        if (pickerState.slotIdx === 2 && found.element) {
            enemyTankElement = found.element;
        }
        closeHeroPickerModal();
        renderWarBuilder();
    } else if (pickerState.mode === 'war') {
        const conflict = findHeroLockConflict(value, activeWarTeamIdx);
        if (conflict.locked) {
            const msg = conflict.sameTeam
                ? `ฮีโร่รหัส ${value} อยู่ในทีมนี้อยู่แล้ว`
                : `ฮีโร่รหัส ${value} ถูกใช้ไปแล้วใน "ทีมหลัก ${conflict.teamIdx + 1}" (กฎ War 6 ทีมหลัก ห้ามใช้ตัวรหัสเดียวกันซ้ำ — แต่สามารถใส่ในทีมสำรอง 7–10 ได้)`;
            alert(msg);
            return;
        }
        warTeams[activeWarTeamIdx][pickerState.slotIdx] = value;
        saveWarTeamsState();
        closeHeroPickerModal();
        renderWarBuilder();
    } else if (pickerState.mode === 'titan') {
        const conflict = findTitanHeroLockConflict(value, pickerState.titanTeamIdx, pickerState.slotIdx);
        if (conflict.locked) {
            const msg = conflict.sameTeam
                ? `ฮีโร่รหัส ${value} อยู่ในทีมนี้อยู่แล้ว`
                : `ฮีโร่รหัส ${value} ถูกใช้ไปแล้วใน "ทีม ${conflict.otherTeamIdx + 1}" (ทีม 1 และทีม 2 ห้ามใช้ตัวซ้ำ — แต่สามารถนำไปใส่ใน "ทีม 3 เลือดไททัน < 50%" ได้ครับ)`;
            alert(msg);
            return;
        }
        const bundle = ensureTitanTargetTeams();
        bundle.teams[pickerState.titanTeamIdx][pickerState.slotIdx] = value;
        saveTitanBuilderState();
        closeHeroPickerModal();
        renderTitanCommandCenter();
    } else if (pickerState.mode === 'ref_titan') {
        refDraftState.heroes[pickerState.slotIdx] = value;
        delete refDraftState.customSubOverrides[pickerState.slotIdx];
        closeHeroPickerModal();
        renderReferenceTeamSection(getActiveTitanConfig(), ensureTitanTargetTeams());
    }
}

// =========================================================================
// UNIFIED DETAIL MODAL (SUPPORTS BASE HERO VIEW & PERSONAL ROSTER VIEW)
// =========================================================================
let modalCurrentBaseHero = null;
let modalCurrentRosterItem = null;
let modalCurrentVariant = 'base';

function openBaseHeroModal(encodedName) {
    const name = decodeURIComponent(encodedName);
    const base = lookupBaseHero(name);
    if (!base) return;
    modalCurrentBaseHero = base;
    modalCurrentRosterItem = null; // Pure public view!
    modalCurrentVariant = base._cardVariant || 'base';
    populateAndShowModal();
}

function openRosterInstanceModal(rosterId) {
    const r = MY_ROSTER_DATA.find(x => x.id === rosterId);
    if (!r) return;
    modalCurrentRosterItem = r;
    modalCurrentBaseHero = lookupBaseHero(r);
    modalCurrentVariant = r.isSoulSwap ? 'ss' : 'base';
    populateAndShowModal();
}

function switchModalVariant(v) {
    modalCurrentVariant = v;
    populateAndShowModal();
}

function populateAndShowModal() {
    const base = modalCurrentBaseHero;
    const r = modalCurrentRosterItem;
    const isSS = modalCurrentVariant === 'ss';

    const variantTabs = document.getElementById('modalVariantTabs');
    if (base && base.has_soul_swap) {
        variantTabs.style.display = 'flex';
        document.getElementById('tabBaseForm').classList.toggle('active', !isSS);
        document.getElementById('tabSSForm').classList.toggle('active', isSS);
    } else {
        variantTabs.style.display = 'none';
    }

    const displayName = r ? `${r.name} (${r.id})` : (isSS && base && base.ss_title ? base.ss_title : (base ? base.name : 'Hero'));
    document.getElementById('modalHeroName').textContent = displayName;
    document.getElementById('modalHeroTitle').textContent = (base && base.title) ? base.title : (r ? `ฮีโร่ในคลัง (${r.heroClass})` : 'Mythwars Hero');

    const elmName = r ? r.element : (base ? base.element : 'Fire');
    const elmMeta = ELEMENT_META[elmName] || ELEMENT_META.Fire;
    const thumbFile = base ? ((isSS && base.ss_thumb) ? base.ss_thumb : base.thumb) : null;

    document.getElementById('modalThumbWrap').innerHTML = thumbFile
        ? `<img src="thumbs/${thumbFile}" class="modal-thumb" style="border-color:${elmMeta.color};">`
        : `<div class="modal-thumb-placeholder">${elmMeta.emoji}</div>`;

    const speedVal = r ? r.speed : (base ? base.mana_speed : 'Average');
    const classVal = r ? r.heroClass : (base ? base.class : '');
    const rolesBadges = (base && base.roles || []).map(role => `<button type="button" class="modal-badge clickable" onclick="applyCompendiumQuickFilter('role', '${role.replace(/'/g, "\\'")}')" title="ดูฮีโร่บทบาท ${role} ทั้งหมด" style="background:rgba(59,130,246,0.18); color:#93c5fd;">🎯 ${role}</button>`).join('');

    document.getElementById('modalBadges').innerHTML = `
        <button type="button" class="modal-badge clickable" onclick="applyCompendiumQuickFilter('elm', '${elmName.replace(/'/g, "\\'")}')" title="ดูฮีโร่ธาตุ ${elmName} ทั้งหมด" style="background:${elmMeta.color}22; border:1px solid ${elmMeta.color}; color:${elmMeta.color};">
            ${elmMeta.emoji} ${elmName}
        </button>
        <button type="button" class="modal-badge clickable ${getSpeedClass(speedVal)}" onclick="applyCompendiumQuickFilter('speed', '${speedVal.replace(/'/g, "\\'")}')" title="ดูฮีโร่ Mana Speed: ${speedVal} ทั้งหมด" style="background:rgba(255,255,255,0.06);">⚡ ${speedVal}</button>
        ${classVal ? `<button type="button" class="modal-badge clickable" onclick="applyCompendiumQuickFilter('class', '${classVal.replace(/'/g, "\\'")}')" title="ดูฮีโร่คลาส ${classVal} ทั้งหมด" style="background:rgba(255,255,255,0.06);">🛡️ ${classVal}</button>` : ''}
        ${base && base.min_power && base.max_power ? `<span class="modal-badge" style="background:rgba(255,255,255,0.06); color:#cbd5e1;">Base Power: ${base.min_power}–${base.max_power}</span>` : ''}
        ${rolesBadges}
    `;

    // Personal Roster Box (ONLY shown when opened from My Roster / Planner / Team Builder)
    const rosterBox = document.getElementById('modalRosterInstanceBox');
    if (r) {
        rosterBox.style.display = 'block';
        rosterBox.innerHTML = `
            <div class="skill-box" style="border-color:rgba(241,196,15,0.5); background:rgba(241,196,15,0.06);">
                <div class="skill-box-title" style="color:#f1c40f;">👑 ข้อมูลพลังปัจจุบันในไอดีของคุณ (จากแท็บ Heroes)</div>
                <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                    <span class="r-pill r-pill-now" style="font-size:0.9rem; padding:4px 10px;">⚡ Now Power: ${r.nowPower}</span>
                    <span class="r-pill ${r.evolve === 4 ? 'r-pill-evo4' : 'r-pill-evo'}" style="font-size:0.85rem; padding:4px 10px;">
                        Evolve: ขั้น ${r.evolve} ${r.evolve === 4 ? '(ปลดล็อก Mana Regen +5%)' : ''}
                    </span>
                    <span class="r-pill ${String(r.level) === '85' ? 'r-pill-lv85' : ''}" style="font-size:0.85rem; padding:4px 10px; background:rgba(255,255,255,0.08);">
                        Level: ${r.level} ${String(r.level) === '85' ? '(Limit Break)' : ''}
                    </span>
                    <span class="r-pill" style="font-size:0.85rem; padding:4px 10px; background:rgba(59,130,246,0.18); color:#93c5fd;">
                        Talent: +${r.talent} • Sp.Skill: ${r.spSkill}/8
                    </span>
                    <span class="r-pill r-pill-status" style="font-size:0.85rem; padding:4px 10px;">Status: ${r.status || '—'}</span>
                </div>
            </div>
        `;
    } else {
        rosterBox.style.display = 'none';
    }

    // Base Skill Description
    const skillTitle = document.getElementById('modalSkillTitle');
    const skillList = document.getElementById('modalSkillList');
    if (base) {
        skillTitle.textContent = isSS ? `⚡ ${base.ss_title || 'Strengthen Skill (Soul Swap)'}` : `⚔️ ${base.special_skill || 'Special Skill (ความสามารถพื้นฐาน)'}`;
        const lines = (isSS && base.ss_description && base.ss_description.length > 0)
            ? base.ss_description
            : ((base.base_description && base.base_description.length > 0) ? base.base_description : (base.special_description || []));
        skillList.innerHTML = lines.length
            ? (typeof renderFormattedSkillLines === 'function'
                ? renderFormattedSkillLines(lines)
                : lines.map(l => `<li>${l.replace(/^[\-•]\s*/, '').trim()}</li>`).join(''))
            : `<li>ไม่มีคำอธิบายสกิลบันทึกไว้</li>`;
    } else {
        skillTitle.textContent = '⚔️ ข้อมูลสกิลพื้นฐาน';
        skillList.innerHTML = `<li style="color:var(--text-muted);">ฮีโร่ตัวนี้มีอยู่ในแท็บ Heroes ของคุณ แต่ยังไม่มีการ์ดคำอธิบายสกิลในฐานข้อมูลสารานุกรม (สามารถเพิ่มภายหลังได้)</li>`;
    }

    // Passive
    const passWrap = document.getElementById('modalPassiveContainer');
    if (base && (base.passive_skill || (base.passive_description && base.passive_description.length > 0))) {
        passWrap.style.display = 'block';
        document.getElementById('modalPassiveTitle').textContent = `✦ Passive: ${base.passive_skill || 'ความสามารถติดตัว'}`;
        document.getElementById('modalPassiveList').innerHTML = (base.passive_description || []).map(l => `<li>${l.replace(/^[\-•]\s*/, '')}</li>`).join('');
    } else {
        passWrap.style.display = 'none';
    }

    // Deep link to dedicated Compendium page (keeps Tab 2-4 in modal while allowing deep dive)
    const deepLinkWrap = document.getElementById('modalDeepLinkWrap');
    if (deepLinkWrap) {
        if (base) {
            deepLinkWrap.style.display = 'block';
            const deepUrl = `hero.html?name=${encodeURIComponent(base.name)}${isSS && base.has_soul_swap ? '&form=ss' : ''}`;
            deepLinkWrap.innerHTML = `<a href="${deepUrl}" class="modal-deep-link-btn">📖 เปิดหน้าวิเคราะห์เชิงลึก ➔</a>`;
        } else {
            deepLinkWrap.style.display = 'none';
            deepLinkWrap.innerHTML = '';
        }
    }

    document.getElementById('heroModal').classList.add('open');
}

// =========================================================================
// EVENT LISTENERS & INITIALIZATION
// =========================================================================
function syncSearchClearButtons() {
    document.querySelectorAll('.search-wrap').forEach(wrap => {
        const input = wrap.querySelector('.search-input');
        if (input) wrap.classList.toggle('has-value', input.value.length > 0);
    });
}

function initSearchClearButtons() {
    document.querySelectorAll('.search-wrap').forEach(wrap => {
        const input = wrap.querySelector('.search-input');
        const clearBtn = wrap.querySelector('.search-clear-btn');
        if (!input || !clearBtn) return;

        const update = () => wrap.classList.toggle('has-value', input.value.length > 0);
        input.addEventListener('input', update);
        clearBtn.addEventListener('click', () => {
            input.value = '';
            update();
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.focus();
        });
        update();
    });
}

function initBackToTop() {
    const btn = document.getElementById('backToTopBtn');
    if (!btn) return;
    const update = () => {
        const isOverflowing = document.documentElement.scrollHeight > window.innerHeight + 40;
        const isScrolled = window.scrollY > 180;
        btn.classList.toggle('visible', isOverflowing && isScrolled);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    btn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    update();
}

document.addEventListener('DOMContentLoaded', () => {
    // Modal close events
    const modal = document.getElementById('heroModal');
    document.getElementById('modalCloseBtn').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

    // Visual Hero Picker Modal events
    const pickerModal = document.getElementById('heroPickerModal');
    document.getElementById('pickerCloseBtn').addEventListener('click', closeHeroPickerModal);
    pickerModal.addEventListener('click', (e) => { if (e.target === pickerModal) closeHeroPickerModal(); });
    const titanFormModal = document.getElementById('titanFormModal');
    if (titanFormModal) {
        titanFormModal.addEventListener('click', (e) => { if (e.target === titanFormModal) closeTitanFormModal(); });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            modal.classList.remove('open');
            closeHeroPickerModal();
            closeTitanFormModal();
        }
    });
    document.querySelectorAll('#pickerElementBtns .filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#pickerElementBtns .filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            pickerState.elmFilter = btn.dataset.elm;
            renderHeroPickerGrid();
        });
    });
    document.getElementById('pickerSearchInput').addEventListener('input', e => {
        pickerState.searchQuery = e.target.value.trim();
        renderHeroPickerGrid();
    });
    document.getElementById('pickerRoleSelect').addEventListener('change', e => {
        pickerState.roleFilter = e.target.value;
        renderHeroPickerGrid();
    });

    // Tab 1 Filter Listeners
    document.querySelectorAll('#compElementBtns .filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#compElementBtns .filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            compElmFilter = btn.dataset.elm;
            renderCompendium();
        });
    });
    document.getElementById('compSearch').addEventListener('input', e => { compSearchQuery = e.target.value.trim(); renderCompendium(); });
    document.getElementById('compRoleSelect').addEventListener('change', e => { compRoleFilter = e.target.value; renderCompendium(); });
    document.getElementById('compSpeedSelect').addEventListener('change', e => { compSpeedFilter = e.target.value; renderCompendium(); });
    document.getElementById('compClassSelect').addEventListener('change', e => { compClassFilter = e.target.value; renderCompendium(); });
    document.getElementById('compSortSelect').addEventListener('change', e => {
        compSortMode = e.target.value;
        if (compSortMode === 'random') reshuffleCompendiumOrder();
        renderCompendium();
    });
    document.getElementById('btnReshuffleComp').addEventListener('click', () => {
        reshuffleCompendiumOrder();
        renderCompendium();
    });

    // Tab 2 Filter Listeners
    document.querySelectorAll('#rosterElementBtns .filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#rosterElementBtns .filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            rosterElmFilter = btn.dataset.elm;
            renderMyRoster();
        });
    });
    document.getElementById('rosterSearch').addEventListener('input', e => { rosterSearchQuery = e.target.value.trim(); renderMyRoster(); });
    document.getElementById('rosterStatusSelect').addEventListener('change', e => { rosterStatusFilter = e.target.value; renderMyRoster(); });
    document.getElementById('rosterEvoSelect').addEventListener('change', e => { rosterEvoFilter = e.target.value; renderMyRoster(); });
    document.getElementById('rosterLbSelect').addEventListener('change', e => { rosterLbFilter = e.target.value; renderMyRoster(); });
    document.getElementById('rosterClassSelect').addEventListener('change', e => { rosterClassFilter = e.target.value; renderMyRoster(); });
    document.getElementById('rosterSortSelect').addEventListener('change', e => { rosterSortMode = e.target.value; renderMyRoster(); });

    document.getElementById('activeWarTeamNameInput').addEventListener('input', e => {
        warTeamMeta[activeWarTeamIdx].name = e.target.value.trim() || (isReserveTeam(activeWarTeamIdx) ? `สำรอง ${activeWarTeamIdx + 1}` : `ทีมหลัก ${activeWarTeamIdx + 1}`);
        saveWarTeamsState();
        document.getElementById('activeTeamAnalyzeLabel').textContent = warTeamMeta[activeWarTeamIdx].name;
        renderAllSixTeamsOverview();
        // Update tab text cleanly without losing input focus
        const tabBtns = document.querySelectorAll('#warTeamTabsBar .war-team-tab');
        if (tabBtns[activeWarTeamIdx]) {
            const team = warTeams[activeWarTeamIdx];
            const filledCount = team.filter(Boolean).length;
            const teamPower = team.reduce((sum, id) => {
                const r = MY_ROSTER_DATA.find(x => x.id === id);
                return sum + (r ? r.nowPower : 0);
            }, 0);
            const icon = isReserveTeam(activeWarTeamIdx) ? '🛡️' : '🚩';
            tabBtns[activeWarTeamIdx].textContent = `${icon} ${warTeamMeta[activeWarTeamIdx].name} (${filledCount}/5)${teamPower > 0 ? ` • ⚡${teamPower}` : ''}`;
        }
    });
    document.getElementById('activeWarTeamNoteInput').addEventListener('input', e => {
        warTeamMeta[activeWarTeamIdx].note = e.target.value;
        saveWarTeamsState();
        renderAllSixTeamsOverview();
    });

    // Tab 3 Titan Team Name & Note Listeners
    const titanTeamNameInp = document.getElementById('activeTitanTeamNameInput');
    if (titanTeamNameInp) {
        titanTeamNameInp.addEventListener('input', e => {
            const bundle = ensureTitanTargetTeams();
            const idx = titanBuilderState.activeTeamIdx;
            const fallback = idx === 2 ? 'ทีม 3 (เลือดไททัน < 50%)' : `ทีม ${idx + 1}`;
            bundle.meta[idx].name = e.target.value.trim() || fallback;
            saveTitanBuilderState();
            document.getElementById('activeTitanTeamAnalyzeLabel').textContent = bundle.meta[idx].name;
            renderAllThreeTitanTeamsOverview(bundle);
            const tabBtns = document.querySelectorAll('#titanTeamTabsBar .war-team-tab');
            if (tabBtns[idx]) {
                const team = bundle.teams[idx];
                const filledCount = team.filter(Boolean).length;
                const pwr = team.reduce((s, id) => {
                    const r = MY_ROSTER_DATA.find(x => x.id === id);
                    return s + (r ? r.nowPower : 0);
                }, 0);
                const icon = idx === 2 ? '🩸' : '⚔️';
                tabBtns[idx].textContent = `${icon} ${bundle.meta[idx].name} (${filledCount}/5)${pwr > 0 ? ` • ⚡${pwr}` : ''}`;
            }
        });
    }
    const titanTeamNoteInp = document.getElementById('activeTitanTeamNoteInput');
    if (titanTeamNoteInp) {
        titanTeamNoteInp.addEventListener('input', e => {
            const bundle = ensureTitanTargetTeams();
            bundle.meta[titanBuilderState.activeTeamIdx].note = e.target.value;
            saveTitanBuilderState();
            renderAllThreeTitanTeamsOverview(bundle);
        });
    }
    const titanTeamScoreInp = document.getElementById('activeTitanTeamBestScoreInput');
    if (titanTeamScoreInp) {
        titanTeamScoreInp.addEventListener('input', e => {
            const bundle = ensureTitanTargetTeams();
            const idx = titanBuilderState.activeTeamIdx;
            bundle.meta[idx].bestScore = Math.max(0, parseInt(e.target.value, 10) || 0);
            saveTitanBuilderState();
            renderAllThreeTitanTeamsOverview(bundle);
            const tabBtns = document.querySelectorAll('#titanTeamTabsBar .war-team-tab');
            if (tabBtns[idx]) {
                const team = bundle.teams[idx];
                const filledCount = team.filter(Boolean).length;
                const pwr = team.reduce((s, id) => {
                    const r = MY_ROSTER_DATA.find(x => x.id === id);
                    return s + (r ? r.nowPower : 0);
                }, 0);
                const icon = idx === 2 ? '🩸' : '⚔️';
                const bestSc = bundle.meta[idx].bestScore;
                tabBtns[idx].textContent = `${icon} ${bundle.meta[idx].name} (${filledCount}/5)${pwr > 0 ? ` • ⚡${pwr}` : ''}${bestSc > 0 ? ` • 🏆${bestSc.toLocaleString()}` : ''}`;
            }
        });
    }
    const refTitleInp = document.getElementById('refTeamTitleInput');
    if (refTitleInp) {
        refTitleInp.addEventListener('input', e => { refDraftState.title = e.target.value; });
    }
    const refScoreInp = document.getElementById('refTeamScoreInput');
    if (refScoreInp) {
        refScoreInp.addEventListener('input', e => { refDraftState.refScore = Math.max(0, parseInt(e.target.value, 10) || 0); });
    }
    const refNoteInp = document.getElementById('refTeamNoteInput');
    if (refNoteInp) {
        refNoteInp.addEventListener('input', e => { refDraftState.note = e.target.value; });
    }

    // Initial Render for All 4 Tabs
    initSearchClearButtons();
    initBackToTop();
    if (typeof applyCustomHeroMetaToBaseData === 'function') applyCustomHeroMetaToBaseData();
    loadWarTeamsState();
    restoreCompendiumState();
    renderCompendium();
    if (pendingCompScrollY > 0) {
        const yToRestore = pendingCompScrollY;
        pendingCompScrollY = 0;
        requestAnimationFrame(() => window.scrollTo(0, yToRestore));
    }
    renderRosterSummaryStats();
    renderMyRoster();
    initTitanCommandCenter();
    document.getElementById('warPickerElmFilter').value = ELEMENT_META[enemyTankElement]?.counterBy || 'all';
    renderWarBuilder();
});
