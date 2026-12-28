// =========================================================================
// HERO INSIGHTS & REVIEWS DATABASE FOR MYTHWARS COMPENDIUM
// Offline-ready global database + localStorage user draft overlay
// NOTE: Strictly excludes Troop & Artifact fields (reserved for future module)
// =========================================================================

const CUSTOM_INSIGHTS_STORAGE_KEY = "mythwars_custom_insights_v1";
const RECENT_HEROES_STORAGE_KEY = "mythwars_recent_heroes_v1";

function getRecentViewedHeroes() {
  try {
    const raw = localStorage.getItem(RECENT_HEROES_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function recordRecentViewedHero(heroName) {
  if (!heroName) return;
  const list = getRecentViewedHeroes().filter(n => n !== heroName);
  list.unshift(heroName);
  if (list.length > 200) list.length = 200;
  try {
    localStorage.setItem(RECENT_HEROES_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {}
}

const HERO_INSIGHTS_DB = {
  // =======================================================================
  // FULL REVIEWED HEROES (Seeded from Review/*.txt)
  // =======================================================================
  "Dante": {
    hasFullReview: true,
    reviewFormLabel: "Base Form",
    grades: {
      defense: {
        wingL: 2,
        flankL: 4,
        tank: 5,
        flankR: 4,
        wingR: 2,
        note: "เหมาะยืน Tank (D5) มากที่สุด เพราะมินเนี่ยนที่เกิดอัตโนมัติทุก 3 เทิร์นช่วยซับดาเมจลูกแก้วและขโมยบัฟทุกเทิร์น ถ้ายืน Flank พอใช้ได้ (D4) แต่ถ้ายืน Wing (D2) จะออกสกิลช้าเกินไป"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 4,
        note: "ใช้บุกได้ดีมากเวลาเจอทีมรับสายบัฟเยอะ ยืน Flank หรือ Wing จะช่วยประคองทีมด้วยการสะท้อนสถานะและส่งมินเนี่ยนขโมยบัฟต่อเนื่อง"
      }
    },
    build: {
      defensePositioning: "Tank (Primary), Flank (Primary)",
      attackUsage: "Yes — ตัวแก้ทางทีมบัฟเยอะและป้องกันสถานะผิดปกติ",
      talentPath: "HP > Shield > Sword",
      limitBreak: "Yes (แนะนำมาก)",
      evo4Priority: "คุ้มค่ามาก (Mana Regen +5% ช่วยให้ออกสกิลไวขึ้น และเสริมความอึดให้มินเนี่ยน 20% HP)"
    },
    matchups: {
      goodPartners: ["Lotesse", "Jimmy and Snowball", "Banepjedet", "Tezcatlipoca", "Njord"],
      comboOrder: [],
      strongAgainst: [
        "ทีมรับสายบัฟเยอะ (Buff-heavy Defense) — มินเนี่ยนขโมยบัฟที่ลบล้างได้ทุกเทิร์น",
        "ทีมแปะสถานะผิดปกติ — หลังยิงสกิล พันธมิตรทุกคนจะสะท้อนสถานะกลับใส่ผู้ร่าย (ติดตัวจนกว่าจะทำงาน)"
      ],
      counteredBy: [
        "ตัวทำลายหรือขโมยมินเนี่ยน (Minion Destroyer / Minion Stealer)",
        "ตัวใบ้หรือตัดมานาโดยตรง (คลาส Paladin กันลดเกราะได้ แต่ไม่กัน Mana Block / Skill Block)"
      ],
      enemyMisplacementTip: "หากศัตรูวาง Dante ไว้ Wing (D2) จะออกสกิลช้าและกดดันน้อยมาก สามารถโยนลูกแก้วจัดการฝั่งตรงข้ามก่อนได้ แต่หากยืน Tank (D5) ควรจัดสีฟ้า 3 ตัวเจาะให้แตกไวๆ หรือพกตัวทำลาย/ขโมยมินเนี่ยน"
    },
    review: {
      author: "คลังรีวิวของคุณ (Review/Dante.txt)",
      updatedAt: "2026",
      defenseSummary: "โดดเด่นมากในตำแหน่ง Defense Tank เพราะมินเนี่ยนเลือด 20% HP ที่เสกให้ตัวเองทุก 3 เทิร์นช่วยลดดาเมจลูกแก้วอย่างมหาศาล ขโมยบัฟศัตรูทุกเทิร์น และเมื่อมินเนี่ยนตายยังเพิ่มมานาให้เจ้าของ จุดอ่อนเดียวคือสาย Paladin ไม่กันสกิลใบ้หรือบล็อกมานา เมื่อได้ยิงสกิลแล้วเพื่อนทั้งทีมจะได้มินเนี่ยน + สะท้อนสถานะติดตัวตลอดเกม จึงเข้าคู่ได้ดีมากกับ Flank สายแข็งอย่าง Lotesse, Jimmy, Banepjedet หรือฮีลความเร็ว Average อย่าง Tezcatlipoca และ Njord",
      offenseSummary: "เป็นตัวเลือกชั้นยอดสำหรับทีมบุกเวลาเจอทีมรับที่บัฟเยอะ แม้ไม่มีตัวขโมยบัฟเฉพาะอย่าง Maui, Lilith หรือ Melia ก็ใช้ Poetry Minion ที่เกิดทุก 3 เทิร์นคอยขโมยบัฟและปั่นมานาเมื่อถูกทำลายได้อย่างคาดไม่ถึง",
      fullText: [
        "Hero Review — Dante (Base Form)",
        "Speed: Average | Defense Positioning: Tank (Primary), Flank (Primary) | Attack Usage: Yes | Talent: HP > Shield > Sword | Future Limit Break: Yes",
        "",
        "Recommended as Defense Tank:",
        "If used as defense tank, this hero will help your team to protect the entire team from getting much of the tiles damage. 20% HP spawning minions every 3 turns will not just help the hero to survive further damage but will steal a buff each turn and if killed will add mana to the owner. Paladin talent however will not block any mana and special skill block. But this hero will have a chance to block Elemental and Regular defense ailments with the talent and this will add some value to its defensive ability. This hero will work very well with lots of heroes to fill the left and right flanks such as Lotesse, Jimmy, Banepjedet or average speed healer like Tezcatlipoca and Njord.",
        "The real deal about this hero is after he manages to fire his special skill where all other allies will benefit the same from the minions plus will also reflect any one status ailment that will last for the entire battle.",
        "",
        "Why this hero should be an option to an attack team?",
        "First the minion protection, then the most critical ability is always the ability of the minion to steal buff from the opposing teams. So if we go against a heavy buffed defense, this hero will help to steal the buffs if you don't have buff steal heroes like Maui, Lilith or Melia. You will be surprised how useful the spawning minion every 3 turns on this hero will help you in attack because it will add mana if killed and will continue stealing buffs as long as it lives."
      ].join("\n")
    }
  },

  "Heimdallr": {
    hasFullReview: false,
    ssReviewHint: true,
    grades: {
      defense: {
        wingL: 3,
        flankL: 2,
        tank: 2,
        flankR: 2,
        wingR: 3,
        note: "ร่างปกติ (Base) ความสามารถจะเน้นตีเป้าหมายเดี่ยวและตัดมานา 40% ยังไม่มีสกิลสาดดาเมจเมื่อฆ่าเป้าหมายเหมือนร่าง Soul Swap"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 4,
        note: "ร่างปกติพอใช้ตัดมานาและยืนดูดเลือด (75% of damage dealt) ได้ แต่จุดเด่นที่สุดในการบุกอยู่ที่ร่างพัฒนา (Soul Swap — กดสลับร่างด้านบนเพื่อดูรีวิวเต็ม)"
      }
    },
    build: {
      defensePositioning: "ไม่แนะนำสำหรับทีมรับระดับสูง (ร่าง SS เด่นกว่ามากในฝั่งบุก)",
      attackUsage: "แนะนำให้ใช้ร่างพัฒนา (Soul Swap) เพื่อคอมโบปิดเป้าสาดทะลุ Dodge",
      talentPath: "Sword > Shield > HP",
      limitBreak: "Yes (คุ้มมากสำหรับร่าง SS)",
      evo4Priority: "น่าปั้นเสริมดาเมจปิดศพและเร่งมานาให้ร่าง SS"
    },
    matchups: {
      goodPartners: ["Mixcoatl", "Autolycus", "Himiko", "J’toss"],
      comboOrder: [
        "Mixcoatl (ลดเกราะธาตุ Holy) หรือ J’toss (ลดเกราะปกติ)",
        "Autolycus / Himiko (ตัดเลือดเป้าหมายเตรียมปิด)",
        "SS Heimdallr (ยิงใส่ Flank เพื่อให้ชัวร์ว่าตาย แล้วดาเมจจะสาดไปโดนตัว Wing ที่หลบเก่ง)"
      ],
      strongAgainst: ["ตัวสายหลบหลีกสูง (Dodge / Horizon Walker) เมื่อใช้ร่าง Soul Swap"],
      counteredBy: ["ทีมลดพลังโจมตี / ตัดมานา"],
      enemyMisplacementTip: "หากเจอในทีมรับเป็นตัวสไนเปอร์ตัดมานา มักไม่คุกคามทั้งทีมเท่าตัวยิงหมู่"
    }
  },

  "Heimdallr::ss": {
    hasFullReview: true,
    reviewFormLabel: "Soul Swap (SS Heimdallr)",
    grades: {
      defense: {
        wingL: 3,
        flankL: 2,
        tank: 2,
        flankR: 2,
        wingR: 3,
        note: "ไม่แนะนำให้ใช้ยืนรับใน War หรือ Tower ระดับสูง แต่พอวางเป็นตัว Wing ทั่วไปได้ (D3)"
      },
      offense: {
        wingL: 5,
        flankL: 5,
        tank: 3,
        flankR: 5,
        wingR: 5,
        note: "ฝั่งบุกใช้งานได้ดีมากเป็นพิเศษ (O5) โดยเฉพาะการยิงใส่ Flank ข้างๆ ตัวสายหลบเพื่อให้ตายแล้วดาเมจเต็มสาดทะลุไปหา Wing ที่ปกติหลบสกิลเก่ง"
      }
    },
    build: {
      defensePositioning: "ไม่แนะนำสำหรับ War/Tower ระดับสูง (พอใช้ยืน Wing ทั่วไปได้)",
      attackUsage: "Extremely Useful — ตัวแก้ทางสายหลบหลีก Horizon Walker",
      talentPath: "Sword > Shield > HP",
      limitBreak: "Yes (จำเป็นเพื่อเพิ่มดาเมจให้การันตีการฆ่าเป้าหลักแล้วสาดข้าง)",
      evo4Priority: "คุ้มค่า (ช่วยเร่งมานาและพลังโจมตีเพื่อปิดศพให้ชัวร์)"
    },
    matchups: {
      goodPartners: ["Mixcoatl", "Autolycus", "Himiko", "J’toss"],
      comboOrder: [
        "Mixcoatl (EDD Holy) หรือ J’toss (Def Down)",
        "Autolycus หรือ Himiko (ช่วยทำดาเมจนำ)",
        "SS Heimdallr (ยิง Flank ที่เลือดน้อย/เกราะแตก เพื่อปิดศพแล้วสาดดาเมจเต็มใส่ Wing สาย Dodge อย่าง Ignis / Marena)"
      ],
      strongAgainst: [
        "สายหลบหลีกสูง / Horizon Walker (เช่น Ignis, Marena) — ดาเมจสาดข้างเคียงเมื่อฆ่าเป้าหมายหลักสำเร็จไม่ถูกหลบ (Un-dodgeable Splash)"
      ],
      counteredBy: [
        "ทีมรับที่ถึกมากจนยิงเป้าหลักไม่ตาย (ต้องพึ่งตัวลดเกราะ/ตัดเลือดช่วยชง)",
        "ตัวลดพลังโจมตีหรือตัดมานา"
      ],
      enemyMisplacementTip: "หากศัตรูวาง SS Heimdallr ยืน Tank/Flank (D2) จะเสียเปรียบเพราะต้องการเพื่อนร่วมทีมลดเกราะชงให้ถึงจะแสดงพลังเต็มที่"
    },
    review: {
      author: "คลังรีวิวของคุณ (Review/Heimdallr.txt)",
      updatedAt: "2026",
      defenseSummary: "ไม่แนะนำให้ใช้ยืนรับใน War หรือ Tower ระดับสูง แต่พอใช้งานในตำแหน่ง Wing ทั่วไปได้ (ดูดเลือดกลับ 75% ของดาเมจที่ทำได้)",
      offenseSummary: "เก่งมากๆ ในทีมบุกและเป็นคำตอบโดยตรงสำหรับแก้ทางฮีโร่ตระกูล Horizon Walker สายหลบหลีกอย่าง Ignis หรือ Marena ตัวเขาเล่นเดี่ยวๆ ไม่สุด ต้องมีสายชงอย่าง Mixcoatl (ลดเกราะธาตุ) / J'toss (ลดเกราะปกติ) และตัวยิงช่วยอย่าง Autolycus / Himiko: เทคนิคคือถ้ายิง Wing สาย Dodge แล้วกลัวหลบ ให้กด SS Heimdallr ยิงใส่ Flank ข้างๆ ให้ตาย ดาเมจเต็มจำนวนจะสาดข้ามไปหา Wing ตัวนั้นโดยไม่โดนหลบ (ทดสอบหลายรอบ Ignis ไม่เคยหลบดาเมจสาดนี้ได้เลย) แถมเวลาฆ่าศัตรูได้ยังเพิ่ม Mana Regen +30% ให้ทั้งทีม 3 เทิร์นด้วย",
      fullText: [
        "Hero Review — SS Heimdallr (Watchman of the Gods)",
        "Speed: Average | Defense Positioning: Not recommended for top tier war or tower defense, but effective as a common wing | Attack Usage: Extremely Useful | Talent: Sword > Shield > HP | Future Limit Break: Yes",
        "",
        "This guy is the answer to dodging Horizon Walker heroes.",
        "Primarily, this hero isn't a stand alone hero in attack. He needs support from utility heroes like J'toss (def down) and Mixcoatl (elemental def down). However, personally this hero is used to make sure you can deal special skill damage to \"Horizon Walker\" heroes like Ignis, Marena, etc. Current meta favors Horizon Walker heroes with very high dodge chance and Ignis can dodge 3 consecutive special skill hits and waste your specials.",
        "",
        "The key feature of this hero is the ability to deal the same full amount of damage to nearby enemies if his special skill manages to kill the primary target. With a combo of Holy utility heroes such as Mixcoatl, J'toss and Himiko, Heimdallr can definitely kill the target hero and deal the same amount of damage to nearby enemies.",
        "",
        "Strategically speaking, if you target to kill Ignis in the wing position, just fire Heimdallr onto the nearby flank. This ensures Ignis receives the exact same damage inflicted on the target and possibly kills it — Ignis has never been able to dodge the splashed damage.",
        "",
        "Recommended Attack Lineups:",
        "- Mixcoatl + Autolycus + SS Heimdallr",
        "- Himiko + Mixcoatl + SS Heimdallr",
        "- Himiko + J'toss + SS Heimdallr"
      ].join("\n")
    }
  },

  "Scheherazade": {
    hasFullReview: true,
    reviewFormLabel: "Base Form",
    grades: {
      defense: {
        wingL: 2,
        flankL: 2,
        tank: 1,
        flankR: 2,
        wingR: 2,
        note: "ไม่แนะนำให้ใช้ยืนทีมรับ (D1–D2) เพราะหน้าที่หลักคือคุมจังหวะบล็อกบัฟเป้าหมายเดี่ยวในฝั่งบุก"
      },
      offense: {
        wingL: 5,
        flankL: 5,
        tank: 3,
        flankR: 5,
        wingR: 5,
        note: "Very Fast Off-color Utility (O5) ใช้แทรกเข้าทีมสีไหนก็ได้เพื่อบล็อกบัฟ/Stack ศัตรูตัวอันตรายก่อนออกสกิล ถ้ายื้อถึงระดับเร่งมานา +11% จะใช้แค่ 6 เม็ดในการออกสกิล!"
      }
    },
    build: {
      defensePositioning: "Not recommended (ไม่แนะนำให้ลงทีมรับ)",
      attackUsage: "Yes — Off-color Buff Blocker / Mana Control",
      talentPath: "Balance",
      limitBreak: "50-50 (ทำเฉพาะเมื่อทรัพยากรเหลือเฟือ — สปีด Very Fast ใช้งานได้ดีอยู่แล้วโดยไม่ต้อง LB)",
      evo4Priority: "คุ้มค่าปานกลาง (+5% Mana Regen ช่วยดันให้ใกล้จุดตัด 11% เพื่อออกสกิลไวระดับ 6 เม็ด)"
    },
    matchups: {
      goodPartners: ["Skadi"],
      comboOrder: [
        "Scheherazade (เรียงลูกแก้วแค่ 6 เม็ดเมื่อได้โบนัสมานา ≥11% แล้วยิงบล็อกตัวบัฟ/Ghost Mode ทันที)",
        "ทำคอมโบหลักของทีมต่ออย่างปลอดภัยระหว่างที่ศัตรูติด Buff Block"
      ],
      strongAgainst: [
        "Angris — บล็อกสถานะ Ghost Mode Buff ทำให้ Angris ทำอะไรไม่ได้เลย",
        "Jimmy and Snowball / Rhadamantus — ตัวพึ่งบัฟหรือ Stack ประจำตัว"
      ],
      counteredBy: [
        "ตัวล้างสถานะทีมเร็ว (Fast Cleanser) หรือตัวกันสถานะผิดปกติ",
        "ทีมสไนเปอร์ดาเมจเพียวที่ไม่พึ่งบัฟ (เพราะ Scheherazade ยิง 300% เป็นดาเมจรอง)"
      ],
      enemyMisplacementTip: "หากเจอในทีมรับมักไม่สร้างแรงกดดันด้านดาเมจ (D1–D2) สามารถปล่อยผ่านหรือพกตัว Cleanse ไปแก้บล็อกบัฟได้ง่าย"
    },
    review: {
      author: "คลังรีวิวของคุณ (Review/Scheherazade.txt)",
      updatedAt: "2026",
      defenseSummary: "ไม่แนะนำให้ใช้เป็นตัวรับ (Defense Positioning: Not recommended)",
      offenseSummary: "แม้เป็นฮีโร่ยุคเก่าแต่มีมูลค่าสูงมากในเมต้าปัจจุบัน เหมาะสุดๆ เป็นตัวแทรกต่างสี (Off-color Mana/Buff Control) ในทีมบุกเพื่อซื้อเวลารอคอมโบหลักของทีม สกิลยิง 300% ไม่ใช่จุดหลัก แต่จุดชี้ขาดคือการ 'ห้ามเป้าหมายร่ายบัฟหรือ Stack' จึงแก้ทาง Jimmy, Rhadamantus และตัวสุดอันตรายอย่าง Angris ได้ชะงัด (บล็อก Ghost Mode ได้สนิท) จุดเด่นคือสปีด Very Fast ไม่จำเป็นต้องทุ่ม Limit Break แค่ทำ Mana Regen รวมให้ถึง 11% ก็ยิงได้ด้วยลูกแก้วเพียง 6 เม็ดแล้ว สามารถจับคู่กับ LB Skadi ปิดเกมทีมรับสาย Angris ระหว่างปั้นกระดานได้อย่างปลอดภัย",
      fullText: [
        "Hero Review — Scheherazade",
        "Speed: Very Fast | Defense Positioning: Not recommended | Attack Usage: Yes | Talent: Balance | Future Limit Break: 50-50 (do it if you have lots of resources)",
        "Recommended as an off-color mana control in attack.",
        "",
        "This may be an old hero, but nowadays has a very high value. If you are lining up your attack team, and you need an assurance before you can charge your combo, this hero will help you a lot! That 300% damage is not important, but this hero will block a hero from casting any buffs or stacks to the allies or onto the enemy team. Highly recommended to be used on heroes like Jimmy, Rhadamantus and the most fearsome Angris. Angris will definitely do nothing if you use this hero's buff blocker because she will block the ghost mode buff.",
        "",
        "Being Very Fast, she doesn't need any fancy Limit Break — she will only need 6 matching tiles to fire if you have a minimal 11% mana regen bonus on her. If you have LB Skadi and this hero, you can safely use both when attacking any Angris defenses while you are moving the board to charge your kill combo."
      ].join("\n")
    }
  },

  "Angris": {
    hasFullReview: true,
    grades: {
      defense: {
        wingL: 2,
        flankL: 4,
        tank: 5,
        flankR: 4,
        wingR: 2,
        note: "จุดชี้ขาดอยู่ที่ตำแหน่ง Tank (D5) เพราะสปีด Slow จะได้รับลูกแก้วกลางกระดานมากที่สุด ทำให้ออกสกิลเข้า Spirit Mode 3 เทิร์นได้ไว และจบทุกเทิร์นจะยิง AoE 250% + ดูดมานาทีมบุกจนปั้นสกิลไม่ทัน ส่วน Wing (D2) อ่อนกว่ามากเพราะออกสกิลช้า"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 4,
        flankR: 4,
        wingR: 4,
        note: "ในทีมบุกสปีด Slow ต้องพกตัวฮีล/ตัวช่วยยื้อหรือเล่น 3-1-1 / 3-2 ให้รอดจนได้ร่าย 1 ครั้ง หากเปิด Spirit Mode ได้เมื่อไหร่จะคุมเกมขาดทั้งยิงหมู่และตัดมานา 3 เทิร์นติด"
      }
    },
    build: {
      defensePositioning: "Tank (ช่องกลาง — ดีที่สุดและอันตรายที่สุด) / Flank (รองลงมา)",
      attackUsage: "Yes — Slow AoE + Mana Cut Finisher (ควรมีตัวฮีลหรือตัวช่วยเร่งมานา)",
      talentPath: "Defense > HP (เน้นยืน Tank ให้นานที่สุดเพื่อเข้า Spirit Mode)",
      limitBreak: "แนะนำ (สำหรับสายวาง Tank เพื่อยื้อให้ถึงจังหวะร่ายสกิล)",
      evo4Priority: "สูง (+5% Mana Regen ช่วยลดข้อจำกัดสปีด Slow ให้ร่ายไวขึ้น)"
    },
    matchups: {
      goodPartners: ["Sila", "Vita", "Skadi", "Scheherazade"],
      comboOrder: [
        "แผนหลักที่พิสูจน์แล้ว (3 Nature Fast + 1-1): Vita ยิงเตะ Angris ออกจาก Tank + ล้างมานาเหลือ 0 ➔ ssArtio ลดเกราะ & บัฟตีปกติ +100% ➔ Sila ลบล้าง Spirit Mode (ลบได้แม้เป็น Undispellable!) + แปะ Mindless Attack ➔ Fuxi & Dante(2) เสริมลดเกราะ/มินเนี่ยนยื้อทีม",
        "แผนทางเลือก (3 Holy + 2 Nature): Fuxi (-40% Def) ➔ Odysseus (+Atk/Crit) + Erin (400% + Fragile เจาะ Dark) ปิดก่อนออกสกิล หรือใช้ Onyd (กันบัฟใหม่ 3 เทิร์น) + ssSkadi (Mindless Attack) ล็อกไม่ให้เข้า Spirit Mode"
      ],
      strongAgainst: [
        "ทีมบุกที่ไม่มีตัวลบล้าง Spirit Mode หรือไม่มีตัวบล็อกบัฟ/Mindless Attack (โดน AoE 250% + ดูดมานาทุกเทิร์น)"
      ],
      counteredBy: [
        "Sila (Nature • Fast) — ล้าง Spirit Mode ได้แม้เป็น Undispellable Buff + แปะ Mindless Attack 3 เทิร์น",
        "Vita (Nature • Fast) — สลับตำแหน่งเตะ Angris ออกจาก Tank + ล้างมานาเหลือ 0",
        "Scheherazade (Holy • Very Fast) / Onyd (Nature • Average) — บล็อกบัฟใหม่ กันไม่ให้เข้า Spirit Mode",
        "Skadi / ssSkadi — แปะ Mindless Attack ให้ตีพวกเดียวกันเองเมื่อมานาเต็ม",
        "ทีม Holy เจาะเร็ว (Odysseus + Fuxi + Erin)"
      ],
      enemyMisplacementTip: "ถ้า Angris ยืน Wing (ริม) จะออกสกิลช้ามากเพราะเป็น Slow ให้คุมกระดานเก็บตัวกลาง/ข้างก่อนได้ แต่ถ้ายืน Tank (กลาง) ห้ามโยนลูกแก้วเปล่าใส่กลาง ให้ปั้นสีเขียว (Sila / Vita / ssArtio) หรือสีเหลืองจากด้านข้างเพื่อปิดหรือตัดวงจรก่อนออกสกิล"
    },
    review: {
      author: "วิเคราะห์เชิงลึก & แผนจัดทีมตี (อัปเดตจากประสบการณ์จริง)",
      updatedAt: "2026-11",
      defenseSummary: "อันตรายระดับท็อปเมื่อยืน Tank (D5) เพราะรับลูกแก้วกลางกระดานจนออกสกิลไว พอเข้า Spirit Mode 3 เทิร์นได้ จะยิงหมู่ 250% พร้อมดูดมานาทีมบุกทุกเทิร์นจนพลิกเกมยาก แต่ถ้ายืน Wing (D2) จะออกสกิลช้าและรับมือง่ายกว่ามาก",
      offenseSummary: "วิธีแก้ทาง Angris Tank ที่ได้ผลดีที่สุดในคลังคือแกน 3 เขียว Fast (Sila + Vita + ssArtio) ร่วมกับ Fuxi + Dante(2) (หรือ Trajan/Odysseus): Sila สามารถลบ Spirit Mode ได้แม้เป็น Undispellable พร้อมแปะ Mindless Attack, Vita เตะสลับออกจาก Tank + ล้างมานาเหลือ 0 และ ssArtio ลดเกราะ+เร่งดาเมจตีปกติ หรือใช้ Onyd/Scheherazade บล็อกบัฟไม่ให้เข้า Spirit Mode ตั้งแต่แรก",
      fullText: [
        "วิเคราะห์เชิงลึก — Angris (Dark • Slow • Turbulent Mana)",
        "",
        "1. การยืนตำแหน่ง (Positioning)",
        "- ทีมรับ Tank (กลาง): น่ากลัวที่สุด (D5) เพราะได้รับลูกแก้วเยอะสุด ทำให้ลบจุดอ่อนสปีด Slow และเข้า Spirit Mode 3 เทิร์นได้ไว พอเปิดโหมดได้จะยิง AoE 250% + ลดมานาทีมบุกทุกจบเทิร์น",
        "- ทีมรับ Flank (ข้าง): อันตรายรองลงมา (D4) รับไม้ต่อหาก Tank ตายไว แต่เปิดโอกาสให้ทีมบุกปั้นคอมโบฆ่า Tank ก่อนได้",
        "- ทีมรับ Wing (ริม): อ่อนที่สุด (D2) สปีด Slow ทำให้ออกสกิลไม่ทัน โดนคุมกระดานเก็บทีหลังได้ง่าย",
        "- ทีมบุก (Offense): ต้องมีตัวฮีล/ตัวช่วยยื้อหรือเล่น 3-1-1 / 3-2 ให้รอดจนได้ร่าย 1 ครั้ง หากเปิด Spirit Mode ได้จะคุมเกมขาดทันที",
        "",
        "2. ทีมแก้ทาง Angris Tank จากคลังฮีโร่ของเรา",
        "- ทีมที่ 1 (พิสูจน์แล้วว่าชนะได้จริง): Sila + Vita + ssArtio + Fuxi + Dante(2)",
        "  • Sila (Fast): ลบ Spirit Mode ได้แม้เป็น Undispellable Buff + แปะ Mindless Attack 3 เทิร์น + ดูด DoT เป็นเลือด/มานาให้ทีม",
        "  • Vita (Fast): เตะสลับตำแหน่งเอา Angris ออกจาก Tank + ล้างมานาเหลือ 0 + ฮีลทีม 300 HP",
        "  • ssArtio (Fast): ลดเกราะ + Sunder ห้ามฮีล + บัฟ +100% Normal Attack",
        "  • Fuxi (Fast): ลดเกราะ -40% และช่วยตีธาตุ Dark",
        "  • Dante(2): เสก Poetry Minion ช่วยรับดาเมจ ขโมยบัฟ และสะท้อนสถานะ",
        "- ทีมที่ 2 (ทางเลือก 3 Holy + 2 Nature): Fuxi + Erin + Odysseus(1) + Onyd + ssSkadi (หรือสลับ Trajan มาช่วยฮีล)"
      ].join("\n")
    }
  },

  // =======================================================================
  // TACTICAL PROFILES WITHOUT FULL WRITTEN REVIEW (hasFullReview: false)
  // =======================================================================
  "Leonardo da Vinci": {
    hasFullReview: false,
    grades: {
      defense: {
        wingL: 2,
        flankL: 4,
        tank: 2,
        flankR: 4,
        wingR: 2,
        note: "สกิลบัฟ 'Caster and nearby allies' ทำให้ไม่ควรวางริมสุด (D2) เพราะเสียระยะบัฟไป 1 ตัว ควรยืน Flank (D4)"
      },
      offense: {
        wingL: 3,
        flankL: 5,
        tank: 2,
        flankR: 5,
        wingR: 3,
        note: "ฝั่งบุกเหมาะยืน Flank ช่อง 2 หรือ 4 ที่สุด (O5) เพื่อให้บัฟและโบนัสโดนครบ 3 ตัว (ตัวเอง+ซ้าย+ขวา) ถ้ายืนริมสุดได้แค่ O3 และถ้ายืน Tank กลางมีความเสี่ยงโดนตีตายไว (O2)"
      }
    },
    build: {
      defensePositioning: "Flank (ควรวางช่อง 2 หรือ 4)",
      attackUsage: "Yes — บุกได้ยอดเยี่ยมในทีมสีฟ้า (วางตำแหน่ง Flank ช่อง 2 หรือ 4)",
      talentPath: "ตามสาย Ranger I",
      limitBreak: "พิจารณาตามทีมหลัก",
      evo4Priority: "ดีสำหรับเร่งจังหวะบัฟมานาทีมสีฟ้า"
    },
    matchups: {
      goodPartners: ["Helcë", "Kanna", "Jimmy and Snowball"],
      strongAgainst: ["ทีมรับแทงค์แดง (ใช้เป็นแกนหลัก 3-1-1 สีฟ้า)"],
      counteredBy: ["ทีมมีตัว Dispel ลบบัฟไว หรือมี Pazuzu ลงโทษทีมสปีด Fast"],
      enemyMisplacementTip: "หากศัตรูวาง Leonardo ไว้ Wing (ช่อง 1 หรือ 5) บัฟของเขาจะหายไป 1 เป้าทันทีเป็นจุดอ่อนให้เจาะ"
    }
  },

  "Helcë": {
    hasFullReview: false,
    grades: {
      defense: {
        wingL: 3,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 3,
        note: "ยืน Flank ช่วยเปิด Dragonslayer Gem และมีระบบชุบตัวเอง 30% HP"
      },
      offense: {
        wingL: 4,
        flankL: 5,
        tank: 2,
        flankR: 5,
        wingR: 4,
        note: "ตี 3 เป้า + DoT ที่แรงขึ้นตามจำนวน Dragonslayer Gem บนกระดาน: ถ้าลงเดี่ยวโดยไม่มีเพื่อน Dragonslayer จะอยู่ที่ O3 แต่ถ้ามีเพื่อนสาย Dragonslayer ร่วมทีม 2–3 ตัว เกรดจะพุ่งเป็น O5 และควรยืน Flank (ช่อง 2/4) เพื่อตี 3 เป้าสะดวก"
      }
    },
    build: {
      defensePositioning: "Flank",
      attackUsage: "Yes — ควรจัดคู่เพื่อนสาย Dragonslayer อย่างน้อย 1–2 ตัว",
      talentPath: "Sword > Shield > HP (เสริมดาเมจและ DoT)",
      limitBreak: "แนะนำเมื่อใช้ในทีม Dragonslayer",
      evo4Priority: "คุ้มค่าสำหรับเพิ่มโอกาสรอดและเร่งสปีดวาง Gem"
    },
    matchups: {
      goodPartners: ["Fenton", "Balas", "Anton", "Qiong Qi"],
      strongAgainst: ["ทีมรับแทงค์แดง (ใช้ในทีม 3-1-1 สีฟ้า หรือทีม Dragonslayer ผสมสี)"],
      counteredBy: ["ตัวลบล้าง DoT (Cleanse) และทีมที่มี Ailment Immunity"],
      enemyMisplacementTip: "หาก Helcë ยืนโดยไม่มีเพื่อนสาย Dragonslayer ร่วมทีม ดาเมจ DoT จากเม็ด Gem จะเบาลงมาก"
    }
  },

  "Kanna": {
    hasFullReview: false,
    grades: {
      defense: {
        wingL: 2,
        flankL: 3,
        tank: 2,
        flankR: 3,
        wingR: 2,
        note: "ข้อเสีย -74% Mana Regeneration หลังบัฟหมดทำให้อันตรายต่อทีมรับตัวเองหากไม่มีตัวกันสถานะ"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 2,
        flankR: 4,
        wingR: 4,
        note: "ระวังข้อเสียแฝง: หลังบัฟเร่งมานา +44% หมดลง ทั้งทีมจะโดน -74% Mana Gen 3 เทิร์น! หากไม่มีตัวกันสถานะ/ล้างสถานะเกรดจะตกไป O2 แต่หากจับคู่กับตัวกันสถานะ (เช่น Kai, Feng) หรือตัวล้างสถานะ เกรดจะขึ้นเป็น O5"
      }
    },
    build: {
      defensePositioning: "ไม่แนะนำ (เสี่ยงทีมตัวเองติด -74% Mana Gen)",
      attackUsage: "เงื่อนไขพิเศษ — ต้องใช้คู่ตัวกันสถานะ (Ailment Immunity) หรือ Cleanser",
      talentPath: "ตามสาย Wizard I",
      limitBreak: "ปานกลาง",
      evo4Priority: "เสริมความถึกและสปีดจบรอบก่อนดีบัฟทำงาน"
    },
    matchups: {
      goodPartners: ["Kai", "Feng", "Anton"],
      strongAgainst: ["ทีมรับที่ต้องรีบปิดเกมภายใน 3 เทิร์นแรก"],
      counteredBy: ["Dante (สะท้อนสถานะ / ทีมที่มี Ailment Immunity ทำให้คานน่าเล่นลำบาก)"],
      enemyMisplacementTip: "หากเจอ Kanna ในทีมรับ ให้ยื้อครบ 3 เทิร์นรอให้ทีมศัตรูติดดีบัฟ -74% Mana Gen จากสกิลตัวเอง"
    }
  },

  "Onyd": {
    hasFullReview: false,
    grades: {
      defense: {
        wingL: 3,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 3,
        note: "ฮีลและล้างสถานะมีเงื่อนไขต้องเลือดต่ำกว่า 50% HP ก่อน — ไม่ควรใช้เป็นตัวฮีลหลักเพียงตัวเดียว"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 4,
        note: "จุดเด่นคือการตัดมานา/Dispel แต่ห้ามนับเป็น Healer/Cleanser หลักตัวเดียวของทีมเพราะเงื่อนไขเลือด <50% HP อาจทำให้ทีมพังก่อนฮีลติด"
      }
    },
    build: {
      defensePositioning: "Flank (ควรมี Healer หลักร่วมทีม)",
      attackUsage: "Yes — ใช้คู่กับ Dreamscape Guardian หรือในทีมที่มี Healer หลักอีกตัว",
      talentPath: "ตามสาย Cleric II",
      limitBreak: "ดี (เป็นตัวคลังพลังสูง)",
      evo4Priority: "ดีสำหรับเพิ่มโอกาสรอดจนเงื่อนไข <50% ทำงาน"
    },
    matchups: {
      goodPartners: ["Euryale", "Ouroboros", "Auri"],
      strongAgainst: ["ทีมรับสายบัฟที่ต้อง Dispel"],
      counteredBy: ["ทีมเบิร์สดาเมจแรงที่ปิดเป้าหมายข้ามช่วง <50% HP"],
      enemyMisplacementTip: "หากทีมรับศัตรูใช้ Onyd เป็นฮีลตัวเดียว จะปิดฉากศัตรูได้ง่ายก่อนที่เลือดจะเข้าเงื่อนไข <50%"
    }
  },

  "Pazuzu": {
    hasFullReview: false,
    grades: {
      defense: {
        wingL: 5,
        flankL: 4,
        tank: 2,
        flankR: 4,
        wingR: 5,
        note: "ยอดเยี่ยมมากในตำแหน่ง Wing/Flank (D5) เพราะเป็น Fast ที่ลงโทษทีมบุกสาย Fast/Very Fast — ยิงเพิ่มตัวละ 1 ฮิต (สูงสุด 5 ฮิต) พร้อมลด Attack -35% ต่อเนื่อง"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 2,
        flankR: 4,
        wingR: 4,
        note: "ฝั่งบุกใช้กดดันทีมรับที่มีฮีโร่ Fast เยอะได้ดีมาก"
      }
    },
    build: {
      defensePositioning: "Wing / Flank (D5 Wing)",
      attackUsage: "Yes — เหมาะตีทีมรับที่มีฮีโร่สปีด Fast/Very Fast หลายตัว",
      talentPath: "Sword > HP > Shield",
      limitBreak: "Yes",
      evo4Priority: "คุ้มค่า"
    },
    matchups: {
      goodPartners: ["Odysseus", "Dante", "Kai"],
      strongAgainst: ["ทีมที่ใช้ฮีโร่สปีด Fast / Very Fast เกิน 3 ตัวขึ้นไป"],
      counteredBy: ["ทีมบุกสปีด Average / Slow หรือตัวกันสถานะลด Attack"],
      enemyMisplacementTip: "เวลาบุกใส่ทีมที่มี Pazuzu หลีกเลี่ยงการอัดตัว Fast 4–5 ตัวเข้าไป เพราะจะโดนยิงครบ 5 ฮิต!"
    }
  },

  "Aengus Mac Og": {
    hasFullReview: false,
    reflectsElements: ["Fire"],
    grades: {
      defense: {
        wingL: 3,
        flankL: 4,
        tank: 4,
        flankR: 4,
        wingR: 3,
        note: "ตัวกับดักสำคัญ! แม้จะเป็นธาตุ Nature แต่เมื่อออกสกิลแล้วจะสะท้อนธาตุ Fire (Reflect Fire) หากทีมบุกเผลอใช้ทีมไฟ 3 ตัวขึ้นไปจะแพ้ทางทันที"
      },
      offense: {
        wingL: 3,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 3,
        note: "ใช้ยืนต้านทีมรับสาย Fire หรือใช้ร่วมกับตัวฮีล/Elemental Awaken ธาตุ Nature"
      }
    },
    build: {
      defensePositioning: "Tank / Flank (ใช้ดักทีมบุกสีแดง Fire)",
      attackUsage: "Yes — ใช้แก้ทางทีมไฟหรือบัฟฮีล +100%",
      talentPath: "HP > Shield > Sword",
      limitBreak: "พิจารณาตามทีม Nature",
      evo4Priority: "ปานกลาง"
    },
    matchups: {
      goodPartners: ["ทีมรับธาตุ Nature / ตัวชะลอเกม"],
      strongAgainst: ["ทีมบุกธาตุ Fire (โดยเฉพาะทีม 3-1-1 ที่ใช้ไฟ 3 ตัว — โดนสะท้อน Fire เต็มๆ)"],
      counteredBy: ["ทีมบุกสีอื่นที่ไม่ใช่ Fire หรือตัว Dispel / Buff Blocker อย่าง Scheherazade"],
      enemyMisplacementTip: "เมื่อเจอ Aengus Mac Og ในทีมรับ ห้ามจัดทีมบุก Fire 3+ ตัวเข้าไปตรงๆ โดยไม่มีตัว Dispel หรือ Buff Blocker เด็ดขาด!"
    }
  },

  "Sif::ss": {
    hasFullReview: false,
    reviewFormLabel: "Soul Swap (ssSif)",
    grades: {
      defense: {
        wingL: 3,
        flankL: 3,
        tank: 2,
        flankR: 3,
        wingR: 3,
        note: "ร่างพัฒนาเด่นเรื่องลดเกราะหมู่ -44% ถึง -54% เหมาะฝั่งบุกมากกว่าฝั่งรับ"
      },
      offense: {
        wingL: 4,
        flankL: 4,
        tank: 3,
        flankR: 4,
        wingR: 4,
        note: "กลไกพิเศษ: ร่าง Soul Swap (ssSif) ถูกนับเป็น 2 ตัวในตระกูล Asgardian! ขอเพื่อน Asgardian อีกเพียง 1 ตัว (รวมเป็น 3) จะเพิ่มลดเกราะหมู่ 6 เทิร์นจาก -44% เป็น -54%"
      }
    },
    build: {
      defensePositioning: "Flank / Wing (เน้นบุกเป็นหลัก)",
      attackUsage: "Yes — ตัวเปิดเกราะหมู่สายฟ้าและตัวบูสต์โบนัสตระกูล Asgardian (นับ 2 ตัว)",
      talentPath: "ตามสาย Wizard II",
      limitBreak: "พิจารณาตามทีมฟ้า",
      evo4Priority: "ปานกลาง"
    },
    matchups: {
      goodPartners: ["เพื่อนตระกูล Asgardian (ช่วยดันครบ 3 ตัวทันทีเพราะ ssSif นับ 2)"],
      strongAgainst: ["ทีมรับสายถึก / แทงค์แดงที่ต้องการลดเกราะหมู่ -54% ระยะยาว 6 เทิร์น"],
      counteredBy: ["ตัว Cleanse ล้างดีบัฟ หรือ Passive ต้าน Defense Ailment"],
      enemyMisplacementTip: "ใช้จุดเด่นการนับ 2 ตัวในทีม Asgardian เพื่อปลดล็อกลดเกราะ -54% โดยเสียช่องทีมน้อยที่สุด"
    }
  }
};

// =========================================================================
// CUSTOM INSIGHTS PERSISTENCE HELPERS (localStorage)
// =========================================================================
function loadCustomInsights() {
  try {
    const raw = localStorage.getItem(CUSTOM_INSIGHTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveCustomInsight(key, insightObj) {
  const all = loadCustomInsights();
  all[key] = insightObj;
  try {
    localStorage.setItem(CUSTOM_INSIGHTS_STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch (e) {
    return false;
  }
}

function deleteCustomInsight(key) {
  const all = loadCustomInsights();
  if (Object.prototype.hasOwnProperty.call(all, key)) {
    delete all[key];
    try {
      localStorage.setItem(CUSTOM_INSIGHTS_STORAGE_KEY, JSON.stringify(all));
      return true;
    } catch (e) {
      return false;
    }
  }
  return false;
}

function _entryHasReview(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (entry.hasFullReview === true) return true;
  const rev = entry.review || {};
  return Boolean(
    (rev.fullText && String(rev.fullText).trim()) ||
    (rev.defenseSummary && String(rev.defenseSummary).trim()) ||
    (rev.offenseSummary && String(rev.offenseSummary).trim())
  );
}

function getHeroInsight(heroName, form = "base") {
  const customAll = loadCustomInsights();
  const baseKey = heroName || "";
  const ssKey = baseKey ? `${baseKey}::ss` : "";

  const getRaw = (k) => {
    if (!k) return { entry: null, source: "none" };
    if (Object.prototype.hasOwnProperty.call(customAll, k)) {
      return { entry: customAll[k], source: "custom" };
    }
    if (Object.prototype.hasOwnProperty.call(HERO_INSIGHTS_DB, k)) {
      return { entry: HERO_INSIGHTS_DB[k], source: "db" };
    }
    return { entry: null, source: "none" };
  };

  const ssRes = getRaw(ssKey);
  const baseRes = getRaw(baseKey);
  const hasSSSeparateReview = _entryHasReview(ssRes.entry);

  if (form === "ss") {
    if (ssRes.entry) {
      return {
        data: ssRes.entry,
        source: ssRes.source,
        keyUsed: ssKey,
        hasSSSeparateReview
      };
    }
    if (baseRes.entry) {
      return {
        data: baseRes.entry,
        source: baseRes.source,
        keyUsed: baseKey,
        hasSSSeparateReview
      };
    }
    return { data: null, source: "none", keyUsed: ssKey, hasSSSeparateReview };
  }

  if (baseRes.entry) {
    return {
      data: baseRes.entry,
      source: baseRes.source,
      keyUsed: baseKey,
      hasSSSeparateReview
    };
  }
  return { data: null, source: "none", keyUsed: baseKey, hasSSSeparateReview };
}

function heroHasFullReview(heroName) {
  if (!heroName) return false;
  const customAll = loadCustomInsights();
  const baseKey = heroName;
  const ssKey = `${heroName}::ss`;
  return (
    _entryHasReview(customAll[baseKey]) ||
    _entryHasReview(customAll[ssKey]) ||
    _entryHasReview(HERO_INSIGHTS_DB[baseKey]) ||
    _entryHasReview(HERO_INSIGHTS_DB[ssKey])
  );
}

// Shared skill-line formatter for both hero.html and index.html modal
function renderFormattedSkillLines(lines) {
  const esc = (s) => String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const elmColors = {
    fire: "#ff4757",
    nature: "#2ed573",
    natures: "#2ed573",
    ice: "#1e90ff",
    dark: "#a55eea",
    holy: "#ffa502"
  };

  const colorizeElements = (html) => html.replace(
    /\b(Fire|Natures?|Ice|Dark|Holy)\b/gi,
    (m) => {
      const c = elmColors[m.toLowerCase()];
      return c ? `<span style="color:${c}; font-weight:700;">${m}</span>` : m;
    }
  );

  let inAwakenBlock = false;
  return (lines || []).map(l => {
    const clean = String(l || "").replace(/^[\-•]\s*/, "").trim();
    const isChargeHead = /^(?:[🔴🟢🔵🟣🟡⚡️]*\s*)?(?:1x|2x|3x|[123]️⃣)\s*mana\s*charge\s*:?$/i.test(clean);
    if (isChargeHead) {
      inAwakenBlock = false;
      return `<li class="skill-charge-heading">${esc(clean)}</li>`;
    }

    const isAwakenLine = /element(?:al)?\s*awaken(?:ing)?/i.test(clean);
    let html = esc(clean);

    if (isAwakenLine) {
      html = colorizeElements(html).replace(
        /(Element(?:al)?\s*Awaken(?:ing)?\s*:?)/gi,
        "<strong>$1</strong>"
      );
      inAwakenBlock = /:\s*$/.test(clean);
      return `<li class="no-bullet">${html}</li>`;
    }

    if (inAwakenBlock) {
      html = colorizeElements(html);
    }
    return `<li>${html}</li>`;
  }).join("");
}
