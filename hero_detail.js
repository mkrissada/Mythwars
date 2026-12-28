// =========================================================================
// HERO COMPENDIUM DETAIL PAGE ENGINE (website/hero.html)
// Offline-ready global script (uses BASE_HEROES_DATA, MECHANICS_DB, HERO_INSIGHTS_DB)
// Strictly public compendium + tactical insights (NO private roster, NO Troop/Artifact)
// =========================================================================

const ELEMENT_META = {
  Fire:   { emoji: "🔥", color: "#ff4757", glow: "rgba(255, 71, 87, 0.35)",  counterBy: "Ice",    strongVs: "Nature" },
  Nature: { emoji: "🌿", color: "#2ed573", glow: "rgba(46, 213, 115, 0.35)", counterBy: "Fire",   strongVs: "Ice" },
  Ice:    { emoji: "❄️", color: "#1e90ff", glow: "rgba(30, 144, 255, 0.35)", counterBy: "Nature", strongVs: "Fire" },
  Dark:   { emoji: "🌑", color: "#a55eea", glow: "rgba(165, 94, 234, 0.35)", counterBy: "Holy",   strongVs: "Holy" },
  Holy:   { emoji: "✨", color: "#ffa502", glow: "rgba(255, 165, 2, 0.35)",  counterBy: "Dark",   strongVs: "Dark" }
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeSearchStr(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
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

  const qClean = q.replace(/[^a-z0-9]/g, "");
  const tClean = t.replace(/[^a-z0-9]/g, "");
  if (qClean && tClean.includes(qClean)) return 72;

  if (qClean.length >= 3) {
    const maxDist = qClean.length >= 6 ? 2 : 1;
    const words = t.split(/[\s\-_()]+/).filter(Boolean);
    let bestDist = Infinity;
    for (const w of [tClean, ...words]) {
      const wClean = w.replace(/[^a-z0-9]/g, "");
      if (!wClean) continue;
      const prefix = wClean.slice(0, qClean.length + 1);
      bestDist = Math.min(
        bestDist,
        levenshteinDistance(qClean, wClean),
        levenshteinDistance(qClean, prefix)
      );
    }
    if (bestDist <= maxDist) return 60 - bestDist * 15;
  }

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
  const s = (speed || "").toLowerCase();
  if (s.includes("very fast")) return "speed-vfast";
  if (s.includes("fast")) return "speed-fast";
  if (s.includes("average")) return "speed-avg";
  if (s.includes("very slow")) return "speed-vslow";
  if (s.includes("slow")) return "speed-slow";
  return "speed-avg";
}

// Lookup index (supports diacritic-insensitive & punctuation-free matching e.g. Helce -> Helcë, J'toss -> J’toss)
const BASE_EXACT_MAP = new Map();
const BASE_NORM_MAP = new Map();
const BASE_ALNUM_MAP = new Map();

BASE_HEROES_DATA.forEach(h => {
  const exact = (h.name || "").toLowerCase().trim();
  const norm = normalizeSearchStr(h.name);
  const alnum = norm.replace(/[^a-z0-9]/g, "");
  BASE_EXACT_MAP.set(exact, h);
  if (!BASE_NORM_MAP.has(norm)) BASE_NORM_MAP.set(norm, h);
  if (alnum && !BASE_ALNUM_MAP.has(alnum)) BASE_ALNUM_MAP.set(alnum, h);
});

function lookupBaseHero(name) {
  if (!name) return null;
  const exact = String(name).toLowerCase().trim();
  if (BASE_EXACT_MAP.has(exact)) return BASE_EXACT_MAP.get(exact);
  const norm = normalizeSearchStr(name);
  if (BASE_NORM_MAP.has(norm)) return BASE_NORM_MAP.get(norm);
  const alnum = norm.replace(/[^a-z0-9]/g, "");
  return BASE_ALNUM_MAP.get(alnum) || null;
}

const SORTED_HERO_NAMES = [...BASE_HEROES_DATA]
  .map(h => h.name)
  .sort((a, b) => a.localeCompare(b));

// =========================================================================
// PAGE STATE & URL NAVIGATION
// =========================================================================
let currentHero = null;
let currentForm = "base"; // 'base' | 'ss'
let isCompareSS = false;
let dropdownActiveIdx = -1;
let expandedMechanics = new Set();

function buildHeroUrl(heroName, form = "base") {
  let url = `hero.html?name=${encodeURIComponent(heroName)}`;
  if (form === "ss") url += "&form=ss";
  return url;
}

function getSkillLinesForForm(hero, form) {
  if (!hero) return [];
  if (form === "ss" && hero.ss_description && hero.ss_description.length > 0) {
    return hero.ss_description;
  }
  if (hero.base_description && hero.base_description.length > 0) {
    return hero.base_description;
  }
  return hero.special_description || [];
}

// =========================================================================
// AUTO-SKILL PARSER (Works for all 530 heroes without manual insights)
// =========================================================================
function analyzeHeroSkillAuto(hero, form = "base") {
  const activeLines = getSkillLinesForForm(hero, form);
  const passiveLines = hero.passive_description || [];
  const activeText = activeLines.join(" ");
  const passiveText = `${hero.passive_skill || ""} ${passiveLines.join(" ")}`;
  const fullText = `${activeText} ${passiveText}`;

  const targetScopes = [];
  if (/caster and nearby allies/i.test(activeText)) {
    targetScopes.push({ text: "ผู้ร่ายและข้างเคียง (Nearby Allies)", cls: "warn" });
  }
  if (/all enemies/i.test(activeText)) {
    targetScopes.push({ text: "ศัตรูทั้งหมด (AoE)", cls: "good" });
  }
  if (/target and (minor damage to )?nearby enemies|target and its nearby enemies/i.test(activeText)) {
    targetScopes.push({ text: "เป้าหมาย + ข้างเคียง (Hit-3)", cls: "" });
  }
  if (/random enemies|random target/i.test(activeText)) {
    targetScopes.push({ text: "สุ่มเป้าหมาย (Random)", cls: "" });
  }
  if (/deals?\s+\d+%\s+damage to the target\b/i.test(activeText) && !/nearby|all enemies/i.test(activeText)) {
    targetScopes.push({ text: "เป้าหมายเดี่ยว (Snipe)", cls: "" });
  }
  if (/all allies|each ally/i.test(activeText)) {
    targetScopes.push({ text: "พันธมิตรทั้งหมด (All Allies)", cls: "good" });
  }

  const healTypes = [];
  if (/recovers?\s+\d+%\s+health|restores?\s+\d+%\s+health|heals?\s+all allies/i.test(activeText)) {
    const condHeal = /if\s+[^.]*(health|hp)\s*(is|<|less than|below)|if\s+ally.*below|when this skill kills/i.test(activeText);
    healTypes.push({
      text: condHeal ? "⚠️ ฮีลแบบมีเงื่อนไข (Conditional Heal)" : "💚 ฮีลตรง (Direct Heal)",
      cls: condHeal ? "warn" : "good"
    });
  }
  if (/regenerate\s+\d+\s+hp\s+over|hp\s+over\s+\d+\s+turns|recover\s+\d+%?\s*hp\s+each turn/i.test(activeText)) {
    healTypes.push({ text: "⏳ ฮีลต่อเนื่อง (HoT)", cls: "good" });
  }
  if (/heals? (the caster|each ally) for \d+% of (total )?damage dealt|steals?\s+\d+\s+hp/i.test(activeText)) {
    healTypes.push({ text: "🩸 ดูดเลือดตามดาเมจ (Lifesteal)", cls: "" });
  }

  const effects = [];
  const effectRules = [
    [/dispels?\s+buffs?\s+from|dispels?\s+taunt/i, "✨ ลบบัฟศัตรู (Dispel)"],
    [/steals?\s+(a\s+dispellable\s+|all\s+(the\s+)?dispellable\s+)?buff/i, "🎭 ขโมยบัฟศัตรู (Buff Steal)"],
    [/dispels?\s+status\s+ailments/i, "💧 ล้างสถานะทีม (Cleanse)"],
    [/immune\s+to\s+(new\s+)?status\s+ailments|immune\s+to\s+direct\s+mana/i, "🛡️ กันสถานะ (Ailment Immunity)"],
    [/reflect\s+(a\s+)?condition|reflect.*status\s+ailment/i, "🪞 สะท้อนสถานะ (Reflect)"],
    [/block.*casting\s+any\s+buffs|cannot\s+gain\s+new\s+buffs/i, "🚫 บล็อกบัฟศัตรู (Buff Blocker)"],
    [/cannot\s+gain\s+mana|can't\s+gain\s+mana|silenced|mindless\s+attack|reduce.*mana|steal.*mana|mana\s+generation.*reduced|mana\s+regeneration\s+reduced/i, "⛓️ คุมมานา / ใบ้ (Mana Control)"],
    [/reduce\s+the\s+maximum\s+health|lose\s+\d+\s+max\s+hp|reduces?\s+.*max\s+hp/i, "📉 ลด Max HP ถาวร"],
    [/extra\s+damage\s+against/i, "⚡ ตีธาตุแพ้ทางแรงขึ้น"],
    [/defense\s+against\s+(fire|nature|ice|dark|holy)\s+is\s+reduced|get\s+-\d+%\s+defense\s+against/i, "🔥 ลดเกราะธาตุ (EDD)"],
    [/defense\s+(is\s+decreased|reduced|\-\d+%)/i, "🛡️ ลดเกราะปกติ (Def Down)"],
    [/\+\d+%\s+attack|gain\s+\d+%\s+(increased\s+)?attack/i, "⚔️ บัฟโจมตี (Atk Up)"],
    [/element(al)?\s+awaken/i, "✨ Element Awaken"],
    [/immediately\s+settle[^.]*damage\s+over\s+time/i, "💥 ระเบิด/ปิดยอด DoT ทันที (DoT Detonator)"],
    [/activate\s+[^.]*mark(ing)?s?\s+immediately/i, "⚡ เร่ง Mark เพื่อนร่วมทีมทำงานทันที (Mark Trigger)"],
    [/\bmark(ing)?s?\b|\bmark\s+1:/i, "🎯 ระบบ Mark / Marking"],
    [/resurrected|revive/i, "🕊️ ชุบชีวิต (Revive)"]
  ];
  effectRules.forEach(([rx, label]) => {
    if (rx.test(fullText)) effects.push(label);
  });

  const warnings = [];
  if (/after\s+(buff\s+)?expire[^.]*all\s+allies\s+get\s+\-/i.test(activeText)) {
    warnings.push("⚠️ ผลเสียต่อทีมเองหลังบัฟหมด (เช่น ลดความเร็วมานาทีมตัวเอง)");
  }
  if (/if\s+the\s+caster\s+dies[^.]*(true\s+damage|mana\s+reduced|penalty)/i.test(activeText) ||
      /penalty\s+effect[^.]*caster\s+will\s+be\s+dealt/i.test(activeText)) {
    warnings.push("⚠️ มีบทลงโทษรุนแรงหากผู้ร่ายตายหรือเงื่อนไขไม่ครบ");
  }
  if (/if\s+(the\s+)?(caster'?s|ally'?s)?\s*(current\s+)?(hp|health)\s*(is|<=|<|below|lowest)/i.test(activeText)) {
    warnings.push("⚠️ เอฟเฟกต์บางส่วนติดเงื่อนไขระดับ HP — ควรมีตัวฮีล/ประคองทีมเสริม");
  }
  if (/if\s+this\s+skill\s+kills|when\s+this\s+skill\s+kills|kills\s+an\s+enemy/i.test(fullText)) {
    warnings.push("⚠️ เอฟเฟกต์โบนัสทำงานเมื่อปิดศพเป้าหมายได้ — ควรคอมโบกับตัวลดเกราะ/ตัดเลือด");
  }
  if (/fast\s+or\s+higher|fast\s+mana\s+speed/i.test(activeText)) {
    warnings.push("⚠️ ลงโทษตามจำนวนตัวสปีด Fast บนฝั่งตรงข้าม");
  }

  const positioningHints = [];
  if (/caster and nearby allies/i.test(activeText)) {
    positioningHints.push("⚠️ สกิลระบุ 'ผู้ร่ายและข้างเคียง (Nearby Allies)' — ควรยืน Flank (ช่อง 2 หรือ 4) หรือ Tank เพื่อไม่ให้เสียระยะบัฟไป 1 เป้า");
  }
  if (/center of the formation|team position 3/i.test(activeText)) {
    positioningHints.push("🎯 มีโบนัสพิเศษเมื่อยืนช่องกลาง (ตำแหน่งที่ 3 / Tank)");
  }

  return { targetScopes, healTypes, effects, warnings, positioningHints };
}

// =========================================================================
// MAIN PAGE RENDERING
// =========================================================================
function renderHeroPage() {
  const params = new URLSearchParams(window.location.search);
  const rawName = params.get("name");
  const reqForm = params.get("form") === "ss" ? "ss" : "base";

  const notFoundBox = document.getElementById("heroNotFoundBox");
  const mainEl = document.getElementById("heroDetailMain");

  const found = rawName ? lookupBaseHero(rawName) : null;
  if (!found) {
    notFoundBox.style.display = "block";
    mainEl.style.display = "none";
    document.getElementById("notFoundHeroLabel").textContent = rawName
      ? `ไม่พบฮีโร่ชื่อ "${rawName}" ในฐานข้อมูล 530 ตัว กรุณาค้นหาจากช่องด้านบน`
      : "ยังไม่ได้ระบุชื่อฮีโร่ใน URL กรุณาพิมพ์ค้นหาชื่อฮีโร่จากช่องด้านบน หรือกลับหน้าหลัก";
    document.title = "ไม่พบฮีโร่ — Mythwars Compendium";
    return;
  }

  notFoundBox.style.display = "none";
  mainEl.style.display = "flex";
  currentHero = found;
  currentForm = (reqForm === "ss" && found.has_soul_swap) ? "ss" : "base";
  document.title = `${found.name} — Mythwars Hero Compendium`;
  if (typeof recordRecentViewedHero === "function") recordRecentViewedHero(found.name);

  const insightResult = getHeroInsight(found.name, currentForm);
  const insight = insightResult.data;
  const autoAnalysis = analyzeHeroSkillAuto(found, currentForm);
  const seriesList = getHeroSeries(found.name, currentForm);
  const mechanicsList = getHeroMechanics(found.name);

  renderBanner(found, currentForm, insightResult, seriesList, mechanicsList);
  renderSkillsSection(found, currentForm, autoAnalysis);
  renderGradesAndBuildSection(found, currentForm, insight, autoAnalysis);
  renderMechanicsSection(found, currentForm, seriesList, mechanicsList);
  renderMatchupsSection(found, insight);
  renderReviewSection(found, currentForm, insightResult);
  updatePrevNextButtons(found.name);
}

function renderBanner(hero, form, insightResult, seriesList, mechanicsList) {
  const elm = ELEMENT_META[hero.element] || ELEMENT_META.Fire;
  const banner = document.getElementById("heroBanner");
  banner.style.borderColor = elm.color;
  banner.style.boxShadow = `0 10px 36px ${elm.glow}`;

  const isSS = form === "ss";
  const thumbFile = (isSS && hero.ss_thumb) ? hero.ss_thumb : hero.thumb;
  const portraitWrap = document.getElementById("heroPortraitWrap");
  portraitWrap.style.borderColor = elm.color;
  portraitWrap.innerHTML = thumbFile
    ? `<img src="thumbs/${escapeHtml(thumbFile)}" alt="${escapeHtml(hero.name)}" class="hero-portrait-img">`
    : `<div class="hero-portrait-placeholder">${elm.emoji}</div>`;

  const displayName = (isSS && hero.ss_title) ? `${hero.name} (${hero.ss_title})` : hero.name;
  document.getElementById("heroName").textContent = displayName;
  document.getElementById("heroTitle").textContent = hero.title || (hero.special_skill ? `Special Skill: ${hero.special_skill}` : "Mythwars Hero Compendium");

  const formSwitcher = document.getElementById("heroFormSwitcher");
  if (hero.has_soul_swap) {
    formSwitcher.style.display = "flex";
    document.getElementById("btnFormBase").classList.toggle("active", !isSS);
    document.getElementById("btnFormSS").classList.toggle("active", isSS);
  } else {
    formSwitcher.style.display = "none";
  }

  const ssCallout = document.getElementById("ssReviewCallout");
  ssCallout.style.display = (!isSS && hero.has_soul_swap && insightResult.hasSSSeparateReview)
    ? "flex"
    : "none";

  // Badges
  const speedStr = hero.mana_speed || "Average";
  const badges = [
    `<a class="meta-pill clickable" href="index.html?elm=${encodeURIComponent(hero.element)}" title="ดูฮีโร่ธาตุ ${escapeHtml(hero.element)} ทั้งหมด" style="background:${elm.color}22; border-color:${elm.color}; color:${elm.color};">${elm.emoji} ${escapeHtml(hero.element)}</a>`,
    `<a class="meta-pill clickable ${getSpeedClass(speedStr)}" href="index.html?speed=${encodeURIComponent(speedStr)}" title="ดูฮีโร่ Mana Speed: ${escapeHtml(speedStr)} ทั้งหมด">⚡ ${escapeHtml(speedStr)}</a>`
  ];
  if (hero.class) {
    badges.push(`<a class="meta-pill clickable" href="index.html?class=${encodeURIComponent(hero.class)}" title="ดูฮีโร่คลาส ${escapeHtml(hero.class)} ทั้งหมด" style="color:var(--text-main);">🛡️ ${escapeHtml(hero.class)}</a>`);
  }
  if (hero.min_power && hero.max_power) {
    badges.push(`<span class="meta-pill" style="color:#fde047;">Base Power: ${hero.min_power}–${hero.max_power}</span>`);
  }
  if (hero.is_hotm) {
    const hotmLabel = hero.hotm_date ? `⚡ HotM (${escapeHtml(hero.hotm_date)})` : "⚡ HotM";
    badges.push(`<span class="meta-pill" style="border-color:rgba(241,196,15,0.5); color:#f1c40f;">${hotmLabel}</span>`);
  }
  (hero.roles || []).forEach(role => {
    badges.push(`<a class="meta-pill clickable" href="index.html?role=${encodeURIComponent(role)}" title="ดูฮีโร่บทบาท ${escapeHtml(role)} ทั้งหมด" style="background:rgba(59,130,246,0.16); border-color:rgba(59,130,246,0.4); color:#93c5fd;">🎯 ${escapeHtml(role)}</a>`);
  });
  seriesList.forEach(s => {
    const wBadge = s.effectiveWeight > 1 ? ` (นับ ${s.effectiveWeight} ตัว!)` : "";
    badges.push(`<span class="meta-pill" style="background:rgba(46,213,115,0.12); border-color:rgba(46,213,115,0.4); color:#86efac;">${escapeHtml(s.series.name)}${wBadge}</span>`);
  });
  mechanicsList.forEach(m => {
    badges.push(`<span class="meta-pill" style="background:rgba(165,94,234,0.15); border-color:rgba(165,94,234,0.45); color:#d8b4fe;">${escapeHtml(m.name)}</span>`);
  });
  document.getElementById("heroMetaBadges").innerHTML = badges.join("");

  // Quick Summary KPIs
  const insight = insightResult.data;
  const bestDef = getBestGrade(insight && insight.grades && insight.grades.defense, "D");
  const bestOff = getBestGrade(insight && insight.grades && insight.grades.offense, "O");
  const lbText = (insight && insight.build && insight.build.limitBreak)
    ? insight.build.limitBreak.split("(")[0].trim()
    : "ยังไม่ประเมิน";
  const hasRev = heroHasFullReview(hero.name);

  document.getElementById("heroQuickSummary").innerHTML = `
    <div class="kpi-tile">
      <div class="kpi-label">🛡️ รับสูงสุด</div>
      <div class="kpi-val" style="color:${bestDef.color};">${escapeHtml(bestDef.label)}</div>
    </div>
    <div class="kpi-tile">
      <div class="kpi-label">⚔️ บุกสูงสุด</div>
      <div class="kpi-val" style="color:${bestOff.color};">${escapeHtml(bestOff.label)}</div>
    </div>
    <div class="kpi-tile">
      <div class="kpi-label">🔼 Limit Break</div>
      <div class="kpi-val" style="font-size:0.84rem;">${escapeHtml(lbText)}</div>
    </div>
    <div class="kpi-tile">
      <div class="kpi-label">📝 สถานะรีวิว</div>
      <div class="kpi-val" style="font-size:0.84rem; color:${hasRev ? "#4ade80" : "#94a3b8"};">
        ${hasRev ? "✅ มีรีวิวเชิงลึก" : "⚪ รอเพิ่มรีวิว"}
      </div>
    </div>
  `;
}

function getBestGrade(gradeObj, prefix) {
  if (!gradeObj) return { label: "รอประเมิน", color: "#94a3b8" };
  const slots = [
    ["Tank", gradeObj.tank],
    ["Flank", Math.max(gradeObj.flankL || 0, gradeObj.flankR || 0) || null],
    ["Wing", Math.max(gradeObj.wingL || 0, gradeObj.wingR || 0) || null]
  ].filter(([, val]) => typeof val === "number" && val >= 1 && val <= 5);

  if (slots.length === 0) return { label: "รอประเมิน", color: "#94a3b8" };
  slots.sort((a, b) => b[1] - a[1]);
  const [slotName, score] = slots[0];
  const color = score >= 5 ? "#fde047" : score >= 4 ? "#93c5fd" : score === 3 ? "#e2e8f0" : "#fca5a5";
  return { label: `${prefix}${score} (${slotName})`, color };
}

function renderSkillsSection(hero, form, auto) {
  const isSS = form === "ss";
  const btnCompare = document.getElementById("btnToggleCompareSS");
  if (hero.has_soul_swap) {
    btnCompare.style.display = "inline-flex";
    btnCompare.classList.toggle("primary", isCompareSS);
  } else {
    btnCompare.style.display = "none";
    isCompareSS = false;
  }

  const singleView = document.getElementById("skillSingleView");
  const compareView = document.getElementById("skillCompareView");
  if (isCompareSS && hero.has_soul_swap) {
    singleView.style.display = "none";
    compareView.style.display = "block";

    const baseLines = getSkillLinesForForm(hero, "base");
    const ssLines = (hero.ss_description && hero.ss_description.length > 0)
      ? hero.ss_description
      : [];

    document.getElementById("compareBaseTitle").textContent = `🛡️ Base Form — ${hero.special_skill || hero.name}`;
    document.getElementById("compareBaseList").innerHTML = baseLines.length
      ? renderFormattedSkillLines(baseLines)
      : `<li style="color:var(--text-muted);">ไม่มีข้อความสกิลร่างปกติ</li>`;

    document.getElementById("compareSSTitle").textContent = `⚡ Soul Swap — ${hero.ss_title || "Strengthen Form"}`;
    document.getElementById("compareSSList").innerHTML = ssLines.length
      ? renderFormattedSkillLines(ssLines)
      : `<li style="color:var(--text-muted);">ยังไม่มีข้อความแยกร่าง Soul Swap ใน heroes_base.js (แสดงสกิลรวมทางซ้าย)</li>`;
  } else {
    singleView.style.display = "block";
    compareView.style.display = "none";

    document.getElementById("singleSkillTitle").textContent = isSS
      ? `⚡ ${hero.ss_title || "Strengthen Skill (Soul Swap)"}`
      : `⚔️ ${hero.special_skill || "Special Skill (ความสามารถพื้นฐาน)"}`;

    const lines = getSkillLinesForForm(hero, form);
    document.getElementById("singleSkillList").innerHTML = lines.length
      ? renderFormattedSkillLines(lines)
      : `<li style="color:var(--text-muted);">ไม่มีคำอธิบายสกิลบันทึกไว้</li>`;

    const passWrap = document.getElementById("singlePassiveWrap");
    if (hero.passive_skill || (hero.passive_description && hero.passive_description.length > 0)) {
      passWrap.style.display = "block";
      document.getElementById("singlePassiveTitle").textContent = `✦ Passive: ${hero.passive_skill || "ความสามารถติดตัว"}`;
      document.getElementById("singlePassiveList").innerHTML = (hero.passive_description && hero.passive_description.length > 0)
        ? hero.passive_description.map(l => `<li>${escapeHtml(l.replace(/^[\-•]\s*/, ""))}</li>`).join("")
        : `<li style="color:var(--text-muted);">มี Passive ติดตัว: ${escapeHtml(hero.passive_skill)}</li>`;
    } else {
      passWrap.style.display = "none";
    }
  }

  // Auto-parsed breakdown
  const makeTags = (arr) => arr.length
    ? arr.map(t => typeof t === "string"
        ? `<span class="tag-chip">${escapeHtml(t)}</span>`
        : `<span class="tag-chip ${escapeHtml(t.cls || "")}">${escapeHtml(t.text)}</span>`
      ).join("")
    : `<span style="font-size:0.8rem; color:var(--text-muted);">ไม่มีเงื่อนไขพิเศษที่ตรวจพบ</span>`;

  document.getElementById("autoSkillAnalysisBox").innerHTML = `
    <div class="auto-row">
      <div class="auto-label">🎯 ระยะเป้าหมาย (Target Scope)</div>
      <div class="tag-cloud">${makeTags(auto.targetScopes)}</div>
    </div>
    ${auto.healTypes.length ? `
      <div class="auto-row">
        <div class="auto-label">💚 ลักษณะการฮีล (Heal Type)</div>
        <div class="tag-cloud">${makeTags(auto.healTypes)}</div>
      </div>` : ""}
    <div class="auto-row">
      <div class="auto-label">⚡ ความสามารถสำคัญที่สแกนเจอ</div>
      <div class="tag-cloud">${makeTags(auto.effects)}</div>
    </div>
    ${auto.warnings.length ? `
      <div class="auto-row">
        <div class="auto-label" style="color:#fca5a5;">⚠️ ข้อควรระวัง / เงื่อนไขแฝงของสกิล</div>
        <div class="tag-cloud">${auto.warnings.map(w => `<span class="tag-chip danger">${escapeHtml(w)}</span>`).join("")}</div>
      </div>` : ""}
  `;
}

function renderGradesAndBuildSection(hero, form, insight, auto) {
  const renderMatrixRow = (title, prefix, gradeData, autoHints) => {
    const slots = [
      { key: "wingL", label: "Wing ซ้าย (1)" },
      { key: "flankL", label: "Flank ซ้าย (2)" },
      { key: "tank", label: "🛡️ กลาง / Tank (3)", center: true },
      { key: "flankR", label: "Flank ขวา (4)" },
      { key: "wingR", label: "Wing ขวา (5)" }
    ];

    const slotsHtml = slots.map(sl => {
      const val = gradeData ? gradeData[sl.key] : null;
      const hasVal = typeof val === "number" && val >= 1 && val <= 5;
      const gradeLabel = hasVal ? `${prefix}${val}` : "—";
      const gradeCls = hasVal ? `grade-${val}` : "grade-na";
      return `
        <div class="pos-slot ${sl.center ? "is-center" : ""}">
          <div class="pos-name">${sl.label}</div>
          <div class="pos-grade ${gradeCls}">${gradeLabel}</div>
        </div>
      `;
    }).join("");

    const noteParts = [];
    if (gradeData && gradeData.note) noteParts.push(gradeData.note);
    if (!gradeData && autoHints.length) noteParts.push(...autoHints);

    return `
      <div class="formation-block">
        <div class="formation-header">
          <span>${title}</span>
          ${gradeData ? "" : `<span style="font-size:0.74rem; color:var(--text-muted);">ยังไม่มีเกรดประเมิน (กด "✍️ เขียนรีวิว" เพิ่มได้)</span>`}
        </div>
        <div class="formation-5slots">${slotsHtml}</div>
        ${noteParts.length ? `<div class="formation-note">${noteParts.map(n => escapeHtml(n)).join("<br>")}</div>` : ""}
      </div>
    `;
  };

  const defData = insight && insight.grades ? insight.grades.defense : null;
  const offData = insight && insight.grades ? insight.grades.offense : null;

  document.getElementById("positionGradesWrap").innerHTML =
    renderMatrixRow("🛡️ เกรดฝั่งรับ (Defense Position D1–D5)", "D", defData, []) +
    renderMatrixRow("⚔️ เกรดฝั่งบุก (Offense Position O1–O5)", "O", offData, auto.positioningHints);

  // Build Guide (STRICTLY NO Troop & NO Artifact)
  const b = (insight && insight.build) ? insight.build : {};
  document.getElementById("buildGuideWrap").innerHTML = `
    <div class="build-card">
      <div style="font-size:0.98rem; font-weight:800; color:#f1c40f;">🛠️ แนวทางปั้นตัวระดับสารานุกรม (Build Guide)</div>
      <div class="build-row">
        <div class="build-k">🛡️ ตำแหน่งทีมรับที่แนะนำ (Defense Positioning)</div>
        <div class="build-v">${escapeHtml(b.defensePositioning || "ยังไม่มีข้อมูลบันทึก — ดูคำแนะนำสกิลหรือเพิ่มรีวิวด้านล่าง")}</div>
      </div>
      <div class="build-row">
        <div class="build-k">⚔️ การใช้งานฝั่งบุก (Attack Usage)</div>
        <div class="build-v">${escapeHtml(b.attackUsage || "ยังไม่มีข้อมูลบันทึก")}</div>
      </div>
      <div class="build-row">
        <div class="build-k">🌿 สายเดินรูน / คลาส (Talent Distribution)</div>
        <div class="build-v">${escapeHtml(b.talentPath || (hero.class ? `คลาส ${hero.class} (ยังไม่ได้ระบุสายเดินรูน)` : "ยังไม่มีข้อมูลคลาส/สายเดินรูน"))}</div>
      </div>
      <div class="build-row">
        <div class="build-k">🔼 ความน่าทำ Limit Break (Lv.80 ➔ 85)</div>
        <div class="build-v">${escapeHtml(b.limitBreak || "รอการประเมิน")}</div>
      </div>
      <div class="build-row">
        <div class="build-k">⭐ ความคุ้มค่า Evolve 4 (+5% Mana Regen)</div>
        <div class="build-v">${escapeHtml(b.evo4Priority || "รอการประเมิน")}</div>
      </div>
    </div>
  `;
}

function renderTeammatesGrid(heroNamesList, currentHeroName, gridKey, limit = 16) {
  const uniqueNames = [...new Set(heroNamesList)];
  const showAll = expandedMechanics.has(gridKey);
  const visible = showAll ? uniqueNames : uniqueNames.slice(0, limit);

  const cardsHtml = visible.map(rawName => {
    const matched = lookupBaseHero(rawName);
    const isSelf = matched
      ? normalizeSearchStr(matched.name) === normalizeSearchStr(currentHeroName)
      : normalizeSearchStr(rawName) === normalizeSearchStr(currentHeroName);

    if (!matched) {
      return `
        <div class="mate-chip" style="opacity:0.68; cursor:default;" title="รายชื่อจาก Series Sheet (ยังไม่มีข้อมูลการ์ดใน heroes_base.js)">
          <div class="mate-thumb" style="display:flex; align-items:center; justify-content:center; font-size:1.1rem;">❔</div>
          <div style="min-width:0;">
            <div class="mate-name">${escapeHtml(rawName)}</div>
            <div class="mate-sub">ยังไม่มีข้อมูลการ์ด</div>
          </div>
        </div>
      `;
    }

    const elm = ELEMENT_META[matched.element] || ELEMENT_META.Fire;
    const thumbHtml = matched.thumb
      ? `<img src="thumbs/${escapeHtml(matched.thumb)}" alt="${escapeHtml(matched.name)}" class="mate-thumb" loading="lazy">`
      : `<div class="mate-thumb" style="display:flex; align-items:center; justify-content:center; font-size:1.1rem;">${elm.emoji}</div>`;

    return `
      <a href="${buildHeroUrl(matched.name)}" class="mate-chip ${isSelf ? "is-self" : ""}">
        ${thumbHtml}
        <div style="min-width:0;">
          <div class="mate-name">${elm.emoji} ${escapeHtml(matched.name)}</div>
          <div class="mate-sub">${escapeHtml(matched.mana_speed || "Average")}${isSelf ? " • ตัวนี้" : ""}</div>
        </div>
      </a>
    `;
  }).join("");

  const expandBtn = (!showAll && uniqueNames.length > limit)
    ? `<div style="margin-top:10px;"><button type="button" class="btn-action" onclick="expandTeammateGrid('${escapeHtml(gridKey)}')">แสดงเพื่อนร่วมสายทั้งหมด (${uniqueNames.length} ตัว)</button></div>`
    : "";

  return `<div class="teammates-grid">${cardsHtml}</div>${expandBtn}`;
}

function expandTeammateGrid(gridKey) {
  expandedMechanics.add(gridKey);
  if (currentHero) {
    renderMechanicsSection(currentHero, currentForm, getHeroSeries(currentHero.name, currentForm), getHeroMechanics(currentHero.name));
  }
}

function renderMechanicsSection(hero, form, seriesList, mechanicsList) {
  const seriesWrap = document.getElementById("seriesSectionWrap");
  if (seriesList.length === 0) {
    seriesWrap.innerHTML = `
      <div class="mech-card" style="color:var(--text-muted); font-size:0.88rem;">
        <b>ซีรีส์ / ตระกูล (Series Bonus):</b> ฮีโร่ตัวนี้ยังไม่ได้สังกัดซีรีส์โบนัสแบบนับจำนวนตัวใน <code>mechanics_db.js</code>
      </div>`;
  } else {
    seriesWrap.innerHTML = seriesList.map(({ series, member, effectiveWeight }) => {
      const tiersHtml = (series.tiers && series.tiers.length > 0)
        ? `<div class="tier-list">${series.tiers.map(t => `<span class="tier-pill"><b>${t.count} ตัว:</b> ${escapeHtml(t.effect)}</span>`).join("")}</div>`
        : "";
      const memberNames = getSeriesMembers(series.id);
      return `
        <div class="mech-card" style="border-color: rgba(46, 213, 115, 0.35);">
          <div class="mech-card-title">
            <span>${escapeHtml(series.name)} (เริ่มรับโบนัสที่ ${series.minRequired} ตัว • สมาชิก ${memberNames.length} ตัว)</span>
            ${effectiveWeight > 1 ? `<span class="weight2-badge">⚡ พิเศษ: ร่างนี้นับเป็น ${effectiveWeight} ตัวในซีรีส์!</span>` : ""}
          </div>
          <p style="font-size:0.85rem; color:#cbd5e1; margin-top:6px;">${escapeHtml(series.description || "")}</p>
          ${member.note ? `<p style="font-size:0.82rem; color:#fde68a; margin-top:4px;">💡 ${escapeHtml(member.note)}</p>` : ""}
          ${tiersHtml}
          ${renderTeammatesGrid(memberNames, hero.name, `series_${series.id}`)}
        </div>
      `;
    }).join("");
  }

  const mechWrap = document.getElementById("mechanicsSectionWrap");
  if (mechanicsList.length === 0) {
    mechWrap.innerHTML = `
      <div class="mech-card" style="color:var(--text-muted); font-size:0.88rem;">
        <b>เมคานิคสกิลเฉพาะทาง (Skill Mechanics):</b> ไม่พบแท็กเมคานิคพิเศษใน <code>mechanics_db.js</code>
      </div>`;
  } else {
    mechWrap.innerHTML = mechanicsList.map(m => {
      const mechMembers = getMechanicMembers(m.id);
      return `
        <div class="mech-card" style="border-color: rgba(165, 94, 234, 0.35);">
          <div class="mech-card-title">
            <span>${escapeHtml(m.name)} (สมาชิก ${mechMembers.length} ตัว)</span>
          </div>
          <p style="font-size:0.85rem; color:#cbd5e1; margin-top:6px;">${escapeHtml(m.description || "")}</p>
          ${renderTeammatesGrid(mechMembers, hero.name, `mech_${m.id}`)}
        </div>
      `;
    }).join("");
  }
}

function renderMatchupsSection(hero, insight) {
  const elm = ELEMENT_META[hero.element] || ELEMENT_META.Fire;
  const strongElm = ELEMENT_META[elm.strongVs] || elm;
  const counterElm = ELEMENT_META[elm.counterBy] || elm;

  document.getElementById("elementMatchupBar").innerHTML = `
    <span>${elm.emoji} <b>ธาตุ ${escapeHtml(hero.element)}:</b></span>
    <span style="color:#4ade80;">✅ ตีเข้าธาตุ <b>${strongElm.emoji} ${escapeHtml(elm.strongVs)}</b> แรงขึ้น ×2</span>
    <span style="color:#fca5a5;">⚠️ หากยืนรับ จะแพ้ทางลูกแก้วธาตุ <b>${counterElm.emoji} ${escapeHtml(elm.counterBy)}</b> (ควรใช้ ${counterElm.emoji} 3+ ตัวบุกเจาะ)</span>
  `;

  const m = (insight && insight.matchups) ? insight.matchups : {};
  const partners = m.goodPartners || [];
  const comboOrder = m.comboOrder || [];
  const strongAgainst = m.strongAgainst || [];
  const counteredBy = m.counteredBy || [];

  const partnerChips = partners.length
    ? `<div class="partner-chips">${partners.map(pName => {
        const matched = lookupBaseHero(pName);
        if (matched) {
          const pElm = ELEMENT_META[matched.element] || ELEMENT_META.Fire;
          return `<a href="${buildHeroUrl(matched.name)}" class="partner-link">${pElm.emoji} ${escapeHtml(matched.name)} ➔</a>`;
        }
        return `<span class="partner-static">${escapeHtml(pName)}</span>`;
      }).join("")}</div>`
    : `<div style="font-size:0.83rem; color:var(--text-muted);">ยังไม่ได้ระบุคู่หูเฉพาะ — สามารถดูเพื่อนร่วมสายได้จากหมวด ซีรีส์ &amp; เมคานิค ด้านบน</div>`;

  const comboHtml = comboOrder.length
    ? `<div class="combo-steps">
         <div style="font-size:0.78rem; font-weight:800; color:#fde047; margin-bottom:4px;">⚡ ลำดับการกดสกิลแนะนำ:</div>
         ${comboOrder.map((step, i) => `<div class="combo-step-item"><b>${i + 1}.</b> ${escapeHtml(step)}</div>`).join("")}
       </div>`
    : "";

  document.getElementById("matchupPartnersBox").innerHTML = `
    <div class="matchup-title" style="color:#60a5fa;">🤝 คู่หู &amp; คอมโบแนะนำ</div>
    ${partnerChips}
    ${comboHtml}
  `;

  document.getElementById("matchupStrongBox").innerHTML = `
    <div class="matchup-title" style="color:#4ade80;">✅ ชนะทาง / เหมาะเอาไปบุกทีมแบบไหน</div>
    ${strongAgainst.length
      ? `<ul class="skill-desc-list">${strongAgainst.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ul>`
      : `<div style="font-size:0.83rem; color:var(--text-muted);">ยังไม่มีบันทึกจุดแข็งเฉพาะ</div>`}
  `;

  document.getElementById("matchupCounterBox").innerHTML = `
    <div class="matchup-title" style="color:#fca5a5;">⚠️ แพ้ทาง / ตัวแก้ทางที่ควรระวัง</div>
    ${counteredBy.length
      ? `<ul class="skill-desc-list">${counteredBy.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ul>`
      : `<div style="font-size:0.83rem; color:var(--text-muted);">ยังไม่มีบันทึกตัวแก้ทางเฉพาะ</div>`}
  `;

  document.getElementById("matchupMisplacementBox").innerHTML = `
    <div class="matchup-title" style="color:#fbbf24;">🎯 ช่องโหว่เมื่อศัตรูวางตำแหน่งผิด</div>
    <p style="font-size:0.86rem; color:#e2e8f0;">
      ${escapeHtml(m.enemyMisplacementTip || "ดูคะแนนเกรดฝั่งรับ D1–D5 ด้านบนเพื่อมองหาช่องที่ศัตรูวางผิดตำแหน่ง (เช่น เอา Tank มาวาง Wing หรือเอาตัวบัฟข้างเคียงไปวางริมสุด)")}
    </p>
  `;
}

// =========================================================================
// SECTION 5: REVIEW DISPLAY, INLINE COMPOSER & JS EXPORT
// =========================================================================
function renderReviewSection(hero, form, insightResult) {
  const insight = insightResult.data;
  const rev = (insight && insight.review) ? insight.review : null;
  const hasRev = Boolean(rev && (rev.fullText || rev.defenseSummary || rev.offenseSummary));

  const badge = document.getElementById("reviewStatusBadge");
  if (insightResult.source === "custom") {
    badge.textContent = "💾 บันทึก Draft ในเครื่องแล้ว";
    badge.style.color = "#fde047";
    badge.style.borderColor = "#eab308";
  } else if (hasRev) {
    badge.textContent = `✅ รีวิวจากฐานข้อมูล (${insight.reviewFormLabel || "Base"})`;
    badge.style.color = "#4ade80";
    badge.style.borderColor = "#22c55e";
  } else {
    badge.textContent = "⚪ ยังไม่มีบทความรีวิว";
    badge.style.color = "#94a3b8";
    badge.style.borderColor = "var(--border-default)";
  }

  const customAll = loadCustomInsights();
  const hasAnyDrafts = Object.keys(customAll).length > 0;
  document.getElementById("btnExportAllDrafts").style.display = hasAnyDrafts ? "inline-flex" : "none";

  const displayWrap = document.getElementById("reviewDisplayWrap");
  if (!hasRev) {
    displayWrap.innerHTML = `
      <div class="review-empty">
        <div style="font-size:1.8rem; margin-bottom:6px;">📝</div>
        <div style="font-weight:700; font-size:0.96rem; margin-bottom:6px;">
          ยังไม่มีบทความรีวิวสำหรับ ${escapeHtml(hero.name)}${form === "ss" ? " (Soul Swap)" : ""}
        </div>
        <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:14px;">
          ปัจจุบันมีคลังรีวิวจากไฟล์ Review/ แล้ว 3 ตัว (Dante, SS Heimdallr, Scheherazade) และคุณสามารถเขียนเพิ่มได้ทันทีด้านล่าง
        </p>
        <button type="button" class="btn-action primary" onclick="openReviewEditor()">✍️ เพิ่มรีวิวสำหรับ ${escapeHtml(hero.name)}</button>
      </div>
    `;
  } else {
    displayWrap.innerHTML = `
      ${rev.defenseSummary ? `
        <div class="review-block" style="border-left:4px solid #3b82f6;">
          <div style="font-weight:800; color:#93c5fd; margin-bottom:6px;">🛡️ สรุปวิเคราะห์ฝั่งรับ (Defense Review)</div>
          <div class="review-prose">${escapeHtml(rev.defenseSummary)}</div>
        </div>` : ""}
      ${rev.offenseSummary ? `
        <div class="review-block" style="border-left:4px solid #f59e0b;">
          <div style="font-weight:800; color:#fde68a; margin-bottom:6px;">⚔️ สรุปวิเคราะห์ฝั่งบุก (Offense Review)</div>
          <div class="review-prose">${escapeHtml(rev.offenseSummary)}</div>
        </div>` : ""}
      ${rev.fullText ? `
        <div class="review-block">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <span style="font-weight:800; color:#fff;">📄 บทความรีวิวฉบับเต็ม</span>
            <span style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(rev.author || "My Review")} ${rev.updatedAt ? `• ${escapeHtml(rev.updatedAt)}` : ""}</span>
          </div>
          <div class="review-prose">${escapeHtml(rev.fullText)}</div>
        </div>` : ""}
    `;
  }

  document.getElementById("reviewEditorWrap").classList.remove("open");
}

function openReviewEditor() {
  if (!currentHero) return;
  const editor = document.getElementById("reviewEditorWrap");
  editor.classList.add("open");

  const keyForForm = currentForm === "ss" ? `${currentHero.name}::ss` : currentHero.name;
  document.getElementById("edFormKey").value = currentForm;
  loadInsightIntoEditor(keyForForm);
  editor.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function loadInsightIntoEditor(storageKey) {
  const customAll = loadCustomInsights();
  const isCustom = Object.prototype.hasOwnProperty.call(customAll, storageKey);
  const entry = customAll[storageKey] || HERO_INSIGHTS_DB[storageKey] || {};

  const def = (entry.grades && entry.grades.defense) || {};
  const off = (entry.grades && entry.grades.offense) || {};
  const b = entry.build || {};
  const m = entry.matchups || {};
  const r = entry.review || {};

  const numOrEmpty = v => (typeof v === "number" && v >= 1 && v <= 5) ? String(v) : "";
  document.getElementById("edDefWingL").value = numOrEmpty(def.wingL);
  document.getElementById("edDefFlankL").value = numOrEmpty(def.flankL);
  document.getElementById("edDefTank").value = numOrEmpty(def.tank);
  document.getElementById("edDefFlankR").value = numOrEmpty(def.flankR);
  document.getElementById("edDefWingR").value = numOrEmpty(def.wingR);
  document.getElementById("edDefNote").value = def.note || "";

  document.getElementById("edOffWingL").value = numOrEmpty(off.wingL);
  document.getElementById("edOffFlankL").value = numOrEmpty(off.flankL);
  document.getElementById("edOffTank").value = numOrEmpty(off.tank);
  document.getElementById("edOffFlankR").value = numOrEmpty(off.flankR);
  document.getElementById("edOffWingR").value = numOrEmpty(off.wingR);
  document.getElementById("edOffNote").value = off.note || "";

  document.getElementById("edDefensePositioning").value = b.defensePositioning || "";
  document.getElementById("edAttackUsage").value = b.attackUsage || "";
  document.getElementById("edTalentPath").value = b.talentPath || "";
  document.getElementById("edLimitBreak").value = b.limitBreak || "";
  document.getElementById("edEvo4Priority").value = b.evo4Priority || "";

  document.getElementById("edGoodPartners").value = (m.goodPartners || []).join(", ");
  document.getElementById("edComboOrder").value = (m.comboOrder || []).join(" | ");
  document.getElementById("edStrongAgainst").value = (m.strongAgainst || []).join("\n");
  document.getElementById("edCounteredBy").value = (m.counteredBy || []).join("\n");
  document.getElementById("edEnemyMisplacementTip").value = m.enemyMisplacementTip || "";

  document.getElementById("edDefenseSummary").value = r.defenseSummary || "";
  document.getElementById("edOffenseSummary").value = r.offenseSummary || "";
  document.getElementById("edFullText").value = r.fullText || "";

  document.getElementById("btnDeleteCustomReview").style.display = isCustom ? "inline-flex" : "none";
}

function collectEditorPayload() {
  const parseGrade = (id) => {
    const n = parseInt(document.getElementById(id).value, 10);
    return (!isNaN(n) && n >= 1 && n <= 5) ? n : null;
  };
  const defObj = {
    wingL: parseGrade("edDefWingL"),
    flankL: parseGrade("edDefFlankL"),
    tank: parseGrade("edDefTank"),
    flankR: parseGrade("edDefFlankR"),
    wingR: parseGrade("edDefWingR"),
    note: document.getElementById("edDefNote").value.trim()
  };
  const offObj = {
    wingL: parseGrade("edOffWingL"),
    flankL: parseGrade("edOffFlankL"),
    tank: parseGrade("edOffTank"),
    flankR: parseGrade("edOffFlankR"),
    wingR: parseGrade("edOffWingR"),
    note: document.getElementById("edOffNote").value.trim()
  };
  const hasAnyDef = [defObj.wingL, defObj.flankL, defObj.tank, defObj.flankR, defObj.wingR].some(v => v !== null) || defObj.note;
  const hasAnyOff = [offObj.wingL, offObj.flankL, offObj.tank, offObj.flankR, offObj.wingR].some(v => v !== null) || offObj.note;

  const defSum = document.getElementById("edDefenseSummary").value.trim();
  const offSum = document.getElementById("edOffenseSummary").value.trim();
  const fullTxt = document.getElementById("edFullText").value.trim();
  const formSel = document.getElementById("edFormKey").value;

  const payload = {
    hasFullReview: Boolean(defSum || offSum || fullTxt),
    reviewFormLabel: formSel === "ss" ? "Soul Swap (SS)" : "Base Form",
    grades: {
      defense: hasAnyDef ? defObj : null,
      offense: hasAnyOff ? offObj : null
    },
    build: {
      defensePositioning: document.getElementById("edDefensePositioning").value.trim(),
      attackUsage: document.getElementById("edAttackUsage").value.trim(),
      talentPath: document.getElementById("edTalentPath").value.trim(),
      limitBreak: document.getElementById("edLimitBreak").value.trim(),
      evo4Priority: document.getElementById("edEvo4Priority").value.trim()
    },
    matchups: {
      goodPartners: document.getElementById("edGoodPartners").value.split(",").map(s => s.trim()).filter(Boolean),
      comboOrder: document.getElementById("edComboOrder").value.split("|").map(s => s.trim()).filter(Boolean),
      strongAgainst: document.getElementById("edStrongAgainst").value.split("\n").map(s => s.trim()).filter(Boolean),
      counteredBy: document.getElementById("edCounteredBy").value.split("\n").map(s => s.trim()).filter(Boolean),
      enemyMisplacementTip: document.getElementById("edEnemyMisplacementTip").value.trim()
    },
    review: {
      author: "Custom Review (Saved)",
      updatedAt: new Date().toISOString().slice(0, 10),
      defenseSummary: defSum,
      offenseSummary: offSum,
      fullText: fullTxt
    }
  };
  return { formSel, payload };
}

function openExportModal(title, hint, code) {
  document.getElementById("exportCodeTitle").textContent = title;
  document.getElementById("exportCodeHint").textContent = hint;
  document.getElementById("exportCodeTextarea").value = code;
  document.getElementById("copyFeedbackMsg").textContent = "";
  document.getElementById("exportCodeModal").classList.add("open");
}

// =========================================================================
// QUICK HERO SWITCHER & NAVIGATION
// =========================================================================
function updatePrevNextButtons(heroName) {
  const idx = SORTED_HERO_NAMES.indexOf(heroName);
  const prevIdx = (idx - 1 + SORTED_HERO_NAMES.length) % SORTED_HERO_NAMES.length;
  const nextIdx = (idx + 1) % SORTED_HERO_NAMES.length;

  const btnPrev = document.getElementById("btnPrevHero");
  const btnNext = document.getElementById("btnNextHero");
  btnPrev.title = `ก่อนหน้า: ${SORTED_HERO_NAMES[prevIdx]}`;
  btnNext.title = `ถัดไป: ${SORTED_HERO_NAMES[nextIdx]}`;
  btnPrev.onclick = () => { window.location.href = buildHeroUrl(SORTED_HERO_NAMES[prevIdx]); };
  btnNext.onclick = () => { window.location.href = buildHeroUrl(SORTED_HERO_NAMES[nextIdx]); };
}

function renderQuickSwitcherDropdown(query) {
  const dropdown = document.getElementById("quickHeroDropdown");
  const matches = BASE_HEROES_DATA.map(h => ({
    hero: h,
    score: query ? Math.max(fuzzyScore(query, h.name), fuzzyScore(query, h.title || "")) : 1
  }))
    .filter(x => x.score > 0)
    .sort((a, b) => (query ? b.score - a.score : 0) || a.hero.name.localeCompare(b.hero.name))
    .slice(0, 20);

  dropdownActiveIdx = -1;
  if (matches.length === 0) {
    dropdown.innerHTML = `<div style="padding:12px 14px; font-size:0.84rem; color:var(--text-muted);">ไม่พบฮีโร่ที่ตรงกับคำค้น</div>`;
    dropdown.classList.add("open");
    return;
  }

  dropdown.innerHTML = matches.map(({ hero: h }) => {
    const elm = ELEMENT_META[h.element] || ELEMENT_META.Fire;
    const revIcon = heroHasFullReview(h.name) ? " 📝" : "";
    const thumb = h.thumb
      ? `<img src="thumbs/${escapeHtml(h.thumb)}" class="quick-item-thumb" alt="">`
      : `<div class="quick-item-thumb" style="display:flex;align-items:center;justify-content:center;">${elm.emoji}</div>`;
    return `
      <div class="quick-item" data-hero-name="${escapeHtml(h.name)}">
        ${thumb}
        <div style="min-width:0;">
          <div class="quick-item-name">${elm.emoji} ${escapeHtml(h.name)}${revIcon}</div>
          <div class="quick-item-meta">${escapeHtml(h.mana_speed || "Average")}${h.class ? ` • ${escapeHtml(h.class)}` : ""}</div>
        </div>
      </div>
    `;
  }).join("");

  dropdown.querySelectorAll(".quick-item").forEach(el => {
    el.addEventListener("click", () => {
      window.location.href = buildHeroUrl(el.dataset.heroName);
    });
  });
  dropdown.classList.add("open");
}

function setupScrollSpy() {
  const links = [...document.querySelectorAll(".jump-link")];
  const sections = links.map(l => document.getElementById(l.dataset.sec)).filter(Boolean);

  window.addEventListener("scroll", () => {
    const y = window.scrollY + 150;
    let activeId = sections[0] ? sections[0].id : "";
    for (const sec of sections) {
      if (sec.offsetTop <= y) activeId = sec.id;
    }
    links.forEach(l => l.classList.toggle("active", l.dataset.sec === activeId));
  }, { passive: true });
}

// =========================================================================
// HERO METADATA EDITOR (Class / Base Power / Series / Mechanics)
// =========================================================================
function openHeroMetaEditor() {
  if (!currentHero) return;
  const allCustom = loadCustomHeroMeta();
  const hasCustom = Object.prototype.hasOwnProperty.call(allCustom, currentHero.name);
  const currentSeriesIds = new Set(getHeroSeries(currentHero.name, currentForm).map(x => x.series.id));
  const currentMechIds = new Set(getHeroMechanics(currentHero.name).map(x => x.id));

  document.getElementById("metaEditorTitle").textContent = `✏️ แก้ไขข้อมูลพื้นฐาน / ซีรีส์ — ${currentHero.name}`;
  document.getElementById("metaClassSelect").value = currentHero.class || "";
  document.getElementById("metaMinPower").value = currentHero.min_power ? String(currentHero.min_power) : "";
  document.getElementById("metaMaxPower").value = currentHero.max_power ? String(currentHero.max_power) : "";

  document.getElementById("metaSeriesCheckboxes").innerHTML = (MECHANICS_DB.series || []).map(s => `
    <label class="check-pill">
      <input type="checkbox" value="${escapeHtml(s.id)}" ${currentSeriesIds.has(s.id) ? "checked" : ""}>
      <span>${escapeHtml(s.name)}</span>
    </label>
  `).join("");

  document.getElementById("metaMechanicsCheckboxes").innerHTML = (MECHANICS_DB.mechanics || []).map(m => `
    <label class="check-pill">
      <input type="checkbox" value="${escapeHtml(m.id)}" ${currentMechIds.has(m.id) ? "checked" : ""}>
      <span>${escapeHtml(m.name)}</span>
    </label>
  `).join("");

  document.getElementById("btnResetHeroMeta").style.display = hasCustom ? "inline-flex" : "none";
  document.getElementById("heroMetaEditorModal").classList.add("open");
}

function closeHeroMetaEditor() {
  document.getElementById("heroMetaEditorModal").classList.remove("open");
}

function saveHeroMetaFromModal() {
  if (!currentHero) return;
  const classVal = document.getElementById("metaClassSelect").value.trim();
  const minP = parseInt(document.getElementById("metaMinPower").value, 10);
  const maxP = parseInt(document.getElementById("metaMaxPower").value, 10);
  const seriesIds = [...document.querySelectorAll("#metaSeriesCheckboxes input:checked")].map(el => el.value);
  const mechIds = [...document.querySelectorAll("#metaMechanicsCheckboxes input:checked")].map(el => el.value);

  saveCustomHeroMeta(currentHero.name, {
    class: classVal || null,
    min_power: !isNaN(minP) && minP > 0 ? minP : null,
    max_power: !isNaN(maxP) && maxP > 0 ? maxP : null,
    series: seriesIds,
    mechanics: mechIds
  });

  closeHeroMetaEditor();
  renderHeroPage();
}

// =========================================================================
// INITIALIZATION & EVENT WIRING
// =========================================================================
function initBackToTop() {
  const btn = document.getElementById("backToTopBtn");
  if (!btn) return;
  const update = () => {
    const isOverflowing = document.documentElement.scrollHeight > window.innerHeight + 40;
    const isScrolled = window.scrollY > 180;
    btn.classList.toggle("visible", isOverflowing && isScrolled);
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  update();
}

document.addEventListener("DOMContentLoaded", () => {
  applyCustomHeroMetaToBaseData();
  renderHeroPage();
  setupScrollSpy();
  initBackToTop();

  // Form switching (Base vs SS)
  const setForm = (form) => {
    if (!currentHero) return;
    currentForm = form;
    isCompareSS = false;
    const newUrl = buildHeroUrl(currentHero.name, form);
    window.history.replaceState({}, "", newUrl);
    renderHeroPage();
  };
  document.getElementById("btnFormBase").addEventListener("click", () => setForm("base"));
  document.getElementById("btnFormSS").addEventListener("click", () => setForm("ss"));
  document.getElementById("btnJumpToSSReview").addEventListener("click", () => {
    setForm("ss");
    document.getElementById("sec-review").scrollIntoView({ behavior: "smooth" });
  });

  // Side-by-side compare toggle
  document.getElementById("btnToggleCompareSS").addEventListener("click", () => {
    isCompareSS = !isCompareSS;
    if (currentHero) {
      renderSkillsSection(currentHero, currentForm, analyzeHeroSkillAuto(currentHero, currentForm));
    }
  });

  // Quick Hero Switcher
  const quickInput = document.getElementById("quickHeroSearch");
  const quickDropdown = document.getElementById("quickHeroDropdown");
  quickInput.addEventListener("focus", () => renderQuickSwitcherDropdown(quickInput.value.trim()));
  quickInput.addEventListener("input", () => renderQuickSwitcherDropdown(quickInput.value.trim()));
  quickInput.addEventListener("keydown", (e) => {
    const items = [...quickDropdown.querySelectorAll(".quick-item")];
    if (e.key === "Escape") {
      quickDropdown.classList.remove("open");
      return;
    }
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      dropdownActiveIdx = Math.min(dropdownActiveIdx + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle("highlighted", i === dropdownActiveIdx));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      dropdownActiveIdx = Math.max(dropdownActiveIdx - 1, 0);
      items.forEach((el, i) => el.classList.toggle("highlighted", i === dropdownActiveIdx));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = items[dropdownActiveIdx >= 0 ? dropdownActiveIdx : 0];
      if (target) window.location.href = buildHeroUrl(target.dataset.heroName);
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".quick-switcher")) {
      quickDropdown.classList.remove("open");
    }
  });

  // Review editor actions
  document.getElementById("btnOpenReviewEditor").addEventListener("click", openReviewEditor);
  document.getElementById("btnCancelReviewEditor").addEventListener("click", () => {
    document.getElementById("reviewEditorWrap").classList.remove("open");
  });
  document.getElementById("edFormKey").addEventListener("change", (e) => {
    if (!currentHero) return;
    const key = e.target.value === "ss" ? `${currentHero.name}::ss` : currentHero.name;
    loadInsightIntoEditor(key);
  });

  document.getElementById("btnSaveCustomReview").addEventListener("click", () => {
    if (!currentHero) return;
    const { formSel, payload } = collectEditorPayload();
    const key = formSel === "ss" ? `${currentHero.name}::ss` : currentHero.name;
    saveCustomInsight(key, payload);
    if (formSel === "ss" && currentHero.has_soul_swap) currentForm = "ss";
    else if (formSel === "base") currentForm = "base";
    window.history.replaceState({}, "", buildHeroUrl(currentHero.name, currentForm));
    renderHeroPage();
    document.getElementById("sec-review").scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("btnDeleteCustomReview").addEventListener("click", () => {
    if (!currentHero) return;
    const formSel = document.getElementById("edFormKey").value;
    const key = formSel === "ss" ? `${currentHero.name}::ss` : currentHero.name;
    deleteCustomInsight(key);
    renderHeroPage();
  });

  document.getElementById("btnCopyHeroInsight").addEventListener("click", () => {
    if (!currentHero) return;
    const editorOpen = document.getElementById("reviewEditorWrap").classList.contains("open");
    let key, obj;
    if (editorOpen) {
      const { formSel, payload } = collectEditorPayload();
      key = formSel === "ss" ? `${currentHero.name}::ss` : currentHero.name;
      obj = payload;
    } else {
      const res = getHeroInsight(currentHero.name, currentForm);
      key = res.keyUsed;
      obj = res.data || collectEditorPayload().payload;
    }
    const snippet = `${JSON.stringify(key)}: ${JSON.stringify(obj, null, 2)},`;
    openExportModal(
      `📋 โค้ด JS สำหรับ ${currentHero.name}`,
      "คัดลอกโค้ดด้านล่างไปวางเพิ่มภายใน HERO_INSIGHTS_DB ในไฟล์ website/hero_insights_db.js เพื่อเก็บไว้ใช้งานถาวร",
      snippet
    );
  });

  document.getElementById("btnExportAllDrafts").addEventListener("click", () => {
    const drafts = loadCustomInsights();
    const entries = Object.entries(drafts)
      .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v, null, 2)}`)
      .join(",\n\n");
    openExportModal(
      `📦 Export รีวิวทั้งหมดที่เพิ่มในเครื่อง (${Object.keys(drafts).length} รายการ)`,
      "คัดลอกทั้งหมดนี้ไปต่อท้ายใน HERO_INSIGHTS_DB ภายในไฟล์ website/hero_insights_db.js",
      entries
    );
  });

  // Export Modal close & copy
  const exportModal = document.getElementById("exportCodeModal");
  document.getElementById("btnCloseExportModal").addEventListener("click", () => exportModal.classList.remove("open"));
  exportModal.addEventListener("click", (e) => { if (e.target === exportModal) exportModal.classList.remove("open"); });

  // Hero Metadata Editor Modal events
  const metaModal = document.getElementById("heroMetaEditorModal");
  document.getElementById("btnEditHeroMetaBanner").addEventListener("click", openHeroMetaEditor);
  document.getElementById("btnEditHeroMetaSec3").addEventListener("click", openHeroMetaEditor);
  document.getElementById("btnCloseMetaModal").addEventListener("click", closeHeroMetaEditor);
  metaModal.addEventListener("click", (e) => { if (e.target === metaModal) closeHeroMetaEditor(); });
  document.getElementById("btnSaveHeroMeta").addEventListener("click", saveHeroMetaFromModal);
  document.getElementById("btnResetHeroMeta").addEventListener("click", () => {
    if (!currentHero) return;
    deleteCustomHeroMeta(currentHero.name);
    closeHeroMetaEditor();
    renderHeroPage();
  });
  document.getElementById("btnExportHeroMetaAll").addEventListener("click", () => {
    const allMeta = loadCustomHeroMeta();
    const json = JSON.stringify(allMeta, null, 2);
    openExportModal(
      `📋 ข้อมูลพื้นฐาน / ซีรีส์ / เมคานิคที่แก้ไข (${Object.keys(allMeta).length} ตัว)`,
      "เก็บ JSON นี้ไว้สำรอง หรือส่งให้นิวตันอัปเดตเข้าไฟล์ถาวร (heroes_base.js / mechanics_db.js) ได้เลย",
      json
    );
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeHeroMetaEditor();
      exportModal.classList.remove("open");
    }
  });
  document.getElementById("btnCopyModalCode").addEventListener("click", async () => {
    const ta = document.getElementById("exportCodeTextarea");
    const msg = document.getElementById("copyFeedbackMsg");
    ta.select();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(ta.value);
      } else {
        document.execCommand("copy");
      }
      msg.textContent = "✅ คัดลอกแล้ว!";
    } catch (err) {
      document.execCommand("copy");
      msg.textContent = "✅ เลือกข้อความแล้ว (กด Ctrl+C หากยังไม่เข้าคลิปบอร์ด)";
    }
  });
});
