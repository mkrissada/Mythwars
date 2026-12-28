// =========================================================================
// MECHANICS & SERIES DATABASE FOR MYTHWARS
// Offline-ready plain global script (works on file:// without ES module CORS)
// Strictly separates Series (count-based family bonuses) vs Skill Mechanics
// (Mark, Cursed Demon, Dragon, Ally Minion, DoT Synergy, Element Awaken)
// =========================================================================

const MECHANICS_DB = {
  // -----------------------------------------------------------------------
  // 1. SERIES / FAMILIES (Count-based bonuses when paired on the same team)
  // -----------------------------------------------------------------------
  series: [
    {
      id: "dragonslayer",
      name: "🐉 Legendary Dragonslayer",
      description: "กลุ่มนักล่ามังกร: เมื่อกดใช้สกิลมีโอกาสสร้าง Dragonslayer Gem (สร้าง 50 ดาเมจสุ่มต่อเทิร์นบนรูนสีเดียวกับผู้ร่าย) และเร่งความแรงสกิลสาย Dragonslayer ตามจำนวนเม็ดบนกระดาน",
      minRequired: 2,
      tiers: [
        { count: 2, effect: "โอกาส 30% เสก Dragonslayer Gem เมื่อกดสกิล" },
        { count: 3, effect: "โอกาส 35% เสก Dragonslayer Gem เมื่อกดสกิล" },
        { count: 4, effect: "โอกาส 40% เสก Dragonslayer Gem เมื่อกดสกิล" },
        { count: 5, effect: "โอกาส 45% เสก Dragonslayer Gem เมื่อกดสกิล" }
      ],
      members: [
        "Balas", "Ember Ryn", "Fenton", "Freakeen", "Jellyn", "Jet the Tragic",
        "Kalu", "Maku", "Powrie", "Qiong Qi", "Aase", "Barlow", "Erdgeist",
        "Faunus", "Master Kaeru", "Mayahuel", "Milen & Miger", "Olorun", "Sigurd",
        "Solia", "Tane", "Alon", "Carnisomnia", "Frankino", "Helcë", "Kael",
        "Kofi", "Kāmohoali'i", "Manor", "Nellky", "Qrrazk", "Sharko",
        "Suuliwan", "Valerie", "Ardat-lili", "Corporosus", "Glacius", "Jyarusstha",
        "Mictlantecutli", "Rago", "Siluruser", "Andesite", "Brísingr-Flame of the Deep",
        "Carga", "Falcon", "Kermit", "Kukul", "Natalya", "Surus", "Viracocha",
        "Anton", "Lilith", "Aurora", "Jaki", "Grer", "Priestess Bovina"
      ].map(name => ({ name, weight: 1 }))
    },
    {
      id: "dreamscape",
      name: "🌙 Dreamscape Guardian",
      description: "ผู้พิทักษ์ห้วงนิทรา: เมื่อกดสกิลมีโอกาสเสกรูนธาตุที่มีจำนวนมากที่สุดบนกระดานให้ Enchanted (+50% ดาเมจรูน) และเสริมความสามารถของ Dreamer Rune",
      minRequired: 2,
      tiers: [
        { count: 2, effect: "โอกาส 20% Enchant รูนบนกระดาน (+50% ดาเมจ) / +2 เทิร์นในด่านจำกัดเทิร์น" },
        { count: 3, effect: "โอกาส 25% Enchant รูนบนกระดาน (+50% ดาเมจ) / +4 เทิร์น" },
        { count: 4, effect: "โอกาส 30% Enchant รูนบนกระดาน (+50% ดาเมจ) / +6 เทิร์น" },
        { count: 5, effect: "โอกาส 35% Enchant รูนบนกระดาน (+50% ดาเมจ) / +8 เทิร์น" }
      ],
      members: [
        "Eibon", "Fire Vampire", "Norn Dravna", "Olivia", "Perdidit", "Sapia",
        "Cheshire Cat", "Kuranes", "Onyd", "Seleman", "Venamoin", "Inanna",
        "Ninlil", "Polyphemus", "lranon", "Euryale", "Mora", "Serapis",
        "Uvedon", "Yog-Sothoth", "Carcosain", "Nut", "Ouroboros", "Randolph Carter",
        "Utopus", "Auri", "Hecate", "Caer Ibormeith", "Mellifrea", "Olugbala",
        "Guinevere", "Josef", "Sugrue", "Mahyotan", "Acharne", "Kairos"
      ].map(name => ({ name, weight: 1 }))
    },
    {
      id: "gem_vanguard",
      name: "💎 Gem Vanguard",
      description: "กลุ่มผู้พิทักษ์อัญมณี: เมื่อกดใช้สกิลมีโอกาสสร้าง Skill Gem (อยู่ 5 เทิร์น สูงสุด 6 เม็ด) เพื่อติด Blessing เพิ่มพลังให้สกิลถัดไปของเพื่อนร่วมสีที่มีมานาสูงสุด",
      minRequired: 1,
      tiers: [
        { count: 1, effect: "โอกาส 40% สร้าง Skill Gem (Power / Healing / Weakening)" },
        { count: 2, effect: "โอกาส 45% สร้าง Skill Gem" },
        { count: 3, effect: "โอกาส 50% สร้าง Skill Gem" },
        { count: 4, effect: "โอกาส 55% สร้าง Skill Gem (+1 Blast Bar ใน Gem Vein Quest)" },
        { count: 5, effect: "โอกาส 65% สร้าง Skill Gem (+2 Blast Bar ใน Gem Vein Quest)" }
      ],
      members: [
        "Karen", "Lolite Frost", "Mr.Jim", "Sergerinch"
      ].map(name => ({ name, weight: 1 }))
    },
    {
      id: "descendants_of_the_sun",
      name: "☀️ Descendants of the Sun",
      description: "ทายาทแห่งสุริยะ: ยิ่งมีสมาชิกต่างชื่อในทีมมากเท่าไร ผลเผาไหม้ที่ไม่สามารถลบล้างได้ยิ่งรุนแรงขึ้นเมื่อสมาชิกเลือดต่ำ",
      minRequired: 1,
      tiers: [
        { count: 1, effect: "ศัตรูทั้งหมดโดน Burn 22 ดาเมจ/เทิร์น (ลบล้างไม่ได้) ขณะที่สมาชิกเลือดต่ำ" },
        { count: 2, effect: "ศัตรูทั้งหมดโดน Burn 37 ดาเมจ/เทิร์น (ลบล้างไม่ได้)" },
        { count: 3, effect: "ศัตรูทั้งหมดโดน Burn 64 ดาเมจ/เทิร์น (ลบล้างไม่ได้)" }
      ],
      members: [
        "Camazotz", "Nyame", "Kumbhakarna", "Ah Muzen Cab", "Prometheus"
      ].map(name => ({ name, weight: 1 }))
    },
    {
      id: "asgardian",
      name: "⚡ Asgardian",
      description: "ตระกูลเทพ Asgard: เสริมพลังเมื่อมีสมาชิก Asgardian ครบเงื่อนไข — กรณีพิเศษ: ร่าง Soul Swap ของ Sif (ssSif) ถูกนับจำนวนเป็น 2 ตัวในทีมทันที",
      minRequired: 3,
      tiers: [
        { count: 3, effect: "ปลดล็อกโบนัสตระกูล Asgardian (เช่น ssSif เพิ่มการลดเกราะหมู่จาก -44% เป็น -54%)" }
      ],
      members: [
        {
          name: "Sif",
          weight: 1,
          ssWeight: 2,
          note: "ร่างปกติ (Base) นับเป็น 1 ตัว / ร่าง Soul Swap (ssSif) ถูกนับเป็น 2 ตัวในตระกูล Asgardian"
        }
      ]
    },
    {
      id: "dragon",
      name: "🐲 Dragon",
      description: "เผ่าพันธุ์มังกร (แยกขาดจาก Mark และ Cursed Demon): สกิลหลายตัวทำงานเสริมร่วมกับ Dragon Heroes และกลไก Cursed Gold",
      minRequired: 2,
      tiers: [
        { count: 2, effect: "เปิดใช้งานซินเนอร์จีและโบนัสสายมังกร (Dragon Heroes / Cursed Gold)" }
      ],
      members: [
        "Weard", "Norn Dravna", "Kaelis Ignis", "Ignis", "Bahamut", "Caelum",
        "Lótessë", "Naughty Denver", "Numismatica"
      ].map(name => ({ name, weight: 1 }))
    }
  ],

  // -----------------------------------------------------------------------
  // 2. SKILL MECHANICS (No family count bonus — functional combat mechanics)
  // -----------------------------------------------------------------------
  mechanics: [
    {
      id: "mark",
      name: "🎯 Mark",
      description: "เมคานิคประทับตรา / มาร์กนับถอยหลัง (แยกจาก Dragon และ Cursed Demon): เมื่อครบเทิร์นที่กำหนดจะระเบิดดาเมจ ฮีล หรือเพิ่มมานาให้ทีมอัตโนมัติ",
      members: [
        "Erin", "Mano", "Khidea", "Dimitri", "Van Helsing", "Lamia",
        "Sorwin", "Windy", "Lucifer", "Lydia", "Seraphina", "Vrykolakas",
        "Iryani", "Marcus Bones", "Orianna", "Gofried", "Jigoro Akuma", "Dybbuk",
        "Ignis"
      ]
    },
    {
      id: "cursed_demon",
      name: "😈 Cursed Demon / Fiend",
      description: "เสกปีศาจต้องสาปเกาะตัวศัตรู (แยกจาก Mark และ Dragon): ดูดซับการฮีลของศัตรู ทำดาเมจต่อเนื่อง ลดมานา/พลังโจมตี หรือระเบิดสร้างความเสียหายเมื่อหายไป",
      members: [
        "Chaos", "Eibon", "Hathor", "Jellyn", "Kaelis Ignis", "Norn Dravna",
        "Perdidit", "Bernard Fokke", "Gofried", "Publius of Corinth", "Shambler",
        "Tisiphone", "Aeroides", "Caroline", "Kummer", "Nellky", "Nephthys",
        "Oshun", "Agnes", "Cao Cao", "Dirax", "Hecate", "Zey", "Animus",
        "Corry", "Krampus", "Olugbala", "Rota"
      ]
    },
    {
      id: "ally_minion",
      name: "🐾 Ally Minion",
      description: "เสกมินเนี่ยนคุ้มกันทีม: ช่วยซับดาเมจลูกแก้ว/สกิล (Meat Shield) และทำเอฟเฟกต์เสริมทุกเทิร์น เช่น ขโมยบัฟ ฮีล หรือเร่งมานา",
      members: [
        "Adiana", "Dante", "Elasion", "Falken", "Forseti", "Hestia",
        "Jowangsin", "Oisin", "Phidon", "Sinbad", "Sol", "Vale",
        "Epona", "Hnoss", "Kahindo", "Lamia", "Lu Wu", "Milen & Miger",
        "Oda Nobunaga", "Oneiros", "Seleman", "Vermeer", "Jimmy and Snowball", "Kael",
        "Louis XIV", "Njǫror", "Noel", "Nyx", "Princess Bador", "Puck",
        "Qrrazk", "Takemikazuchi", "Arjun", "Befana", "Cyrus the Great", "Cōātlīcue",
        "Diao Chan", "Dirax", "Europa", "Groa", "Hades", "Jathal",
        "Leporida", "Lifedrinker", "Medea", "Morrigan", "Oberon", "Shyviel",
        "Agni", "Gingerbread and Spice", "Ikarus", "Kermit", "Taurus",
        "Tutankhamun", "Viracocha", "Zerodor", "Ignis"
      ]
    },
    {
      id: "dot_spread",
      name: "🔥 DoT Synergy / Spread",
      description: "คอมโบพิษ/เผาไหม้/เลือดออก (Damage over Time): สามารถแพร่กระจายสถานะ DoT, รีเซ็ตเทิร์น, ขยายดาเมจ หรือระเบิด DoT ออกมาพร้อมกัน",
      members: [
        "Adiana", "Asura", "Athena", "Barnard", "Ember Ryn", "Erik the Red",
        "Hauhu", "Horloge", "Ifrit", "Kahn", "Marcus Licinius Crassus", "Nameless",
        "Oisin", "Phidon", "Siegfried", "Kairos", "Sila", "Venamoin",
        "Vercingetorix", "Asterion", "Belle", "Frankino", "Nephthys", "Timur",
        "Ah Muzen Cab", "Bilqis", "Gruelarn", "Izanami", "Laila", "Lilith",
        "Mictlantecutli", "Morgan le Fay", "Voryssas", "Hannibal Barca", "Ikarus",
        "Kukul", "Mellifera", "Caesar", "Caer Ibormeith", "Cheshire Cat"
      ]
    },
    {
      id: "element_awaken",
      name: "✨ Element Awaken",
      description: "ปลุกพลังธาตุ (Elemental Link): มอบบัฟเฉพาะให้เพื่อนร่วมธาตุเดียวกันทั้งทีมและไม่สามารถถูกลบล้างได้ เหมาะกับทีมสีเดียวกัน 3–5 ตัว",
      members: [
        "Athena", "Cathbad", "Chaos", "Dante", "Deirdre", "Erik the Red",
        "Marcabru", "Rolf Kraki", "Spartacus", "Takeda Shingen", "Tomyris", "Tyr",
        "Aengus Mac Og", "Artio", "Lu Wu", "Margaret I", "Maui", "Miyamoto Musashi",
        "Oda Nobunaga", "Sylph", "Terra", "The Green Knight", "Vermeer", "Basiniom",
        "Bestla", "Elena", "Leonardo da Vinci", "Louis XIV", "Nyx", "Pan",
        "Phayllos of Croton", "Takemikazuchi", "Thales of Miletus", "Timur", "Vali",
        "Varuna", "Xiahou Dun", "Yi Sun-sin", "Anubis", "Bilqis", "Caligula",
        "Cao Cao", "Cyrus the Great", "Diao Chan", "Europa", "Ishtar", "Mary Read",
        "Morgan le Fay", "Perenelle Flamel", "St. Valentine", "Theodora", "Uther Pendragon",
        "Aristotle", "Autolycus", "Bystrouška", "Enrico Dandolo", "Euthykles of Lokori",
        "Hannibal Barca", "Imhotep", "Monkey King", "Odysseus", "Ramesses II", "Trajan"
      ]
    }
  ]
};

const CUSTOM_HERO_META_KEY = "mythwars_custom_hero_meta_v1";

function loadCustomHeroMeta() {
  try {
    const raw = localStorage.getItem(CUSTOM_HERO_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveCustomHeroMeta(heroName, metaObj) {
  if (!heroName) return false;
  const all = loadCustomHeroMeta();
  all[heroName] = metaObj;
  try {
    localStorage.setItem(CUSTOM_HERO_META_KEY, JSON.stringify(all));
    applyCustomHeroMetaToBaseData();
    return true;
  } catch (e) {
    return false;
  }
}

function deleteCustomHeroMeta(heroName) {
  const all = loadCustomHeroMeta();
  if (Object.prototype.hasOwnProperty.call(all, heroName)) {
    delete all[heroName];
    try {
      localStorage.setItem(CUSTOM_HERO_META_KEY, JSON.stringify(all));
    } catch (e) {}
  }
  applyCustomHeroMetaToBaseData();
  return true;
}

function applyCustomHeroMetaToBaseData() {
  if (typeof BASE_HEROES_DATA === "undefined") return;
  const all = loadCustomHeroMeta();
  BASE_HEROES_DATA.forEach(h => {
    if (!Object.prototype.hasOwnProperty.call(h, "_origClass")) {
      h._origClass = h.class;
      h._origMinPower = h.min_power;
      h._origMaxPower = h.max_power;
    }
    const ov = all[h.name];
    h.class = (ov && ov.class) ? ov.class : h._origClass;
    h.min_power = (ov && typeof ov.min_power === "number") ? ov.min_power : h._origMinPower;
    h.max_power = (ov && typeof ov.max_power === "number") ? ov.max_power : h._origMaxPower;
  });
}

function normalizeMechName(name) {
  return (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function _findCustomMetaByNorm(normName) {
  const all = loadCustomHeroMeta();
  for (const [k, v] of Object.entries(all)) {
    if (normalizeMechName(k) === normName) return { name: k, meta: v };
  }
  return null;
}

function getHeroSeries(heroName, form = "base") {
  const target = normalizeMechName(heroName);
  if (!target || typeof MECHANICS_DB === "undefined") return [];
  const customEntry = _findCustomMetaByNorm(target);
  const hasOverride = Boolean(customEntry && Array.isArray(customEntry.meta.series));
  const overrideSet = hasOverride ? new Set(customEntry.meta.series) : null;

  const results = [];
  for (const s of MECHANICS_DB.series) {
    const baseMember = (s.members || []).find(m => normalizeMechName(m.name) === target);
    const inSeries = hasOverride ? overrideSet.has(s.id) : Boolean(baseMember);
    if (inSeries) {
      const member = baseMember || { name: heroName, weight: 1 };
      const effectiveWeight = (form === "ss" && member.ssWeight)
        ? member.ssWeight
        : (member.weight || 1);
      results.push({ series: s, member, effectiveWeight });
    }
  }
  return results;
}

function getHeroMechanics(heroName) {
  const target = normalizeMechName(heroName);
  if (!target || typeof MECHANICS_DB === "undefined") return [];
  const customEntry = _findCustomMetaByNorm(target);
  const hasOverride = Boolean(customEntry && Array.isArray(customEntry.meta.mechanics));
  const overrideSet = hasOverride ? new Set(customEntry.meta.mechanics) : null;

  return (MECHANICS_DB.mechanics || []).filter(m => {
    if (hasOverride) return overrideSet.has(m.id);
    return (m.members || []).some(name => normalizeMechName(name) === target);
  });
}

function getSeriesMembers(seriesId) {
  const s = (MECHANICS_DB.series || []).find(x => x.id === seriesId);
  if (!s) return [];
  const allCustom = loadCustomHeroMeta();
  const baseNames = (s.members || []).map(m => m.name);
  const result = [];
  const seen = new Set();

  baseNames.forEach(name => {
    const norm = normalizeMechName(name);
    const ov = _findCustomMetaByNorm(norm);
    if (ov && Array.isArray(ov.meta.series) && !ov.meta.series.includes(seriesId)) {
      return; // explicitly removed in custom override
    }
    if (!seen.has(norm)) {
      seen.add(norm);
      result.push(name);
    }
  });

  Object.entries(allCustom).forEach(([name, meta]) => {
    if (Array.isArray(meta.series) && meta.series.includes(seriesId)) {
      const norm = normalizeMechName(name);
      if (!seen.has(norm)) {
        seen.add(norm);
        result.push(name);
      }
    }
  });
  return result;
}

function getMechanicMembers(mechId) {
  const m = (MECHANICS_DB.mechanics || []).find(x => x.id === mechId);
  if (!m) return [];
  const allCustom = loadCustomHeroMeta();
  const result = [];
  const seen = new Set();

  (m.members || []).forEach(name => {
    const norm = normalizeMechName(name);
    const ov = _findCustomMetaByNorm(norm);
    if (ov && Array.isArray(ov.meta.mechanics) && !ov.meta.mechanics.includes(mechId)) {
      return;
    }
    if (!seen.has(norm)) {
      seen.add(norm);
      result.push(name);
    }
  });

  Object.entries(allCustom).forEach(([name, meta]) => {
    if (Array.isArray(meta.mechanics) && meta.mechanics.includes(mechId)) {
      const norm = normalizeMechName(name);
      if (!seen.has(norm)) {
        seen.add(norm);
        result.push(name);
      }
    }
  });
  return result;
}
