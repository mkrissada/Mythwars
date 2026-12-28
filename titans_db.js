// =========================================================================
// TITAN DATABASE LAYER (website/titans_db.js)
// Stores pre-configured 14★ & Special Titans + Reference Meta Teams
// (Offline-ready for file:// — User edits, scores & presets sync via localStorage)
// =========================================================================

const DEFAULT_SPECIAL_TITANS = [
    {
        id: 'behemoth-14',
        is14Star: true,
        stars: 14,
        isRare: false,
        name: 'Behemoth',
        element: 'Nature',
        reflectElement: 'none',
        image: 'titans/behemoth.jpg',
        skillName: 'Debuff Counter',
        skillDesc: 'When the hero casts a skill, if the hero has buffs, the damage will be increased by an additional 50% for each buff. If the Titan has a debuff, the damage the Titan received from skills will be reduced by 80% for each debuff (minimum to 0).',
        tacticalHint: 'ห้ามนำฮีโร่ที่แปะดีบัฟ (ลดเกราะ/ลดโจมตี/ไฟเผา/พิษ/ใบ้/Cursed Demon) ลงทีมเด็ดขาด! เน้นฮีโร่สายอัดบัฟหลายไอคอน + บัฟเพิ่ม Skill Damage / Skill Crit + Overheal (เช่น Nomi no Sukune) แล้วปั๊มขวดมานารัวสกิล',
        mechanicRule: 'debuff_counter',
        referenceTeams: [
            {
                id: 'ref-behemoth-jungki',
                title: 'ทีมท็อป JüngKi (สายกองบัฟ + Sumo Power + Skill Crit)',
                refScore: 849170,
                heroes: ['Nomi no Sukune', 'Peridot', 'Odysseus', 'Takemikazuchi', 'Aengus Mac Og'],
                note: '0 Debuff 100% • เปิดขวดใหญ่ใส่ Nomi ➔ Peridot ➔ Takemikazuchi (ช่อง 4 บัฟช่อง 3&5) ➔ Odysseus ➔ Aengus แล้วปั๊มขวดมานารัวสกิล'
            }
        ]
    },
    {
        id: 'green-dragon-14',
        is14Star: true,
        stars: 14,
        isRare: true,
        name: 'Green Dragon',
        element: 'Nature',
        reflectElement: 'Nature',
        image: 'titans/green_dragon.jpg',
        skillName: 'Debuff Counter (Rare • สะท้อนเขียว)',
        skillDesc: 'When the hero casts a skill, if the hero has buffs, the damage will be increased by an additional 50% for each buff. If the Titan has a debuff, the damage the Titan received from skills will be reduced by 80% for each debuff (minimum to 0).',
        tacticalHint: 'กติกาเดียวกับ Behemoth (ห้ามแปะดีบัฟ เน้นอัดบัฟยิงสกิล) แต่เป็น Rare Titan สะท้อนธาตุเขียว (Nature) — ห้ามนำตัวดาเมจสีเขียวลงไปยิงสกิลใส่โดยตรงเพราะจะสะท้อนกลับ!',
        mechanicRule: 'debuff_counter',
        referenceTeams: [
            {
                id: 'ref-greendragon-buff',
                title: 'ทีมกองบัฟไร้ดีบัฟ (หลบสะท้อนสีเขียว)',
                refScore: 650000,
                heroes: ['Nomi no Sukune', 'Peridot', 'Odysseus', 'Takemikazuchi', 'Carga'],
                note: 'ตัดตัวสีเขียวออกเพื่อไม่ให้โดนสะท้อน แล้วใช้ตัวเหลือง/ฟ้าสปีด Fast กดสกิลรับ Sumo Power'
            }
        ]
    },
    {
        id: 'nightmare-14',
        is14Star: true,
        stars: 14,
        isRare: false,
        name: 'Nightmare',
        element: 'Fire',
        reflectElement: 'none',
        image: 'titans/nightmare.jpg',
        skillName: 'Minion Enhancement',
        skillDesc: "The attack of heroes' minions and cursed minions on Titan are increased by 500% and HP are increased by 100%, but the skill damage received by the Titan is reduced by 80%.",
        tacticalHint: 'ดาเมจสกิลโดนลด 80% ให้เน้นตัวเสกฝูงมินเนี่ยน / Cursed Demon (ได้รับโบนัสโจมตี +500% / HP +100%) ควบคู่กับตัวลดเกราะปกติ (-Def), ลดเกราะธาตุ (-EDD) และบัฟโจมตี (+Atk)',
        mechanicRule: 'minion_enhancement',
        referenceTeams: [
            {
                id: 'ref-nightmare-minion',
                title: 'ทีมฝูงหมาป่า + ลดเกราะหนัก (สถิติจริง)',
                refScore: 859331,
                heroes: ['Tyrisia', 'Lúmëa', 'Xolotl', 'Nomi no Sukune', 'Corry'],
                note: 'ใช้ Xolotl เสกมินเนี่ยนหมาป่า + Corry แปะ Grimoire Demon (-30% Def) + Tyrisia (-60% Def) ให้มินเนี่ยน +500% รุมกัด'
            }
        ]
    },
    {
        id: 'golden-roc-14',
        is14Star: true,
        stars: 14,
        isRare: false,
        name: 'Golden Roc',
        element: 'Holy',
        reflectElement: 'none',
        image: 'titans/golden_roc.jpg',
        skillName: 'First Skill Enhancement',
        skillDesc: 'The skill damage Titan receives for the first time in each turn is increased by 300%, and then it is reduced by 40% for each skill damage received in the turn (minimum to 10%).',
        tacticalHint: 'สกิลทำดาเมจฮิตแรกสุดของแต่ละเทิร์นจะแรงขึ้น +300%! ควรปูบัฟโจมตี/ลดเกราะไว้ในเทิร์นก่อนหน้า แล้วเปิดเทิร์นใหม่ด้วยการกดสกิลตัวที่ยิงแรงที่สุดเป็นคนแรกของเทิร์นเสมอ',
        mechanicRule: 'first_skill_enhancement',
        referenceTeams: []
    },
    {
        id: 'ammit-14',
        is14Star: true,
        stars: 14,
        isRare: false,
        name: 'Ammit',
        element: 'Dark',
        reflectElement: 'none',
        image: 'titans/ammit.jpg',
        skillName: 'Minion Enhancement',
        skillDesc: "The attack of heroes' minions and cursed minions on Titan are increased by 500% and HP are increased by 100%, but the skill damage received by the Titan is reduced by 80%.",
        tacticalHint: 'ไททันธาตุมืดแพ้ทางธาตุเหลือง (Holy) เน้นแกนเสกมินเนี่ยน/Cursed Demon (เช่น Corry, Gingerbread and Spice, Xolotl) ร่วมกับลดเกราะหนักๆ เพื่อให้มินเนี่ยน +500% รุมกัดทำแต้มสูงสุด',
        mechanicRule: 'minion_enhancement',
        referenceTeams: [
            {
                id: 'ref-ammit-holy-minion',
                title: 'ทีมท็อป M Obeto (แกนต้นคริสต์มาส + ลดเกราะเหลือง)',
                refScore: 3221698,
                heroes: ['Romeo', 'Mixcoatl', 'Corry', 'Titania', 'Gingerbread and Spice'],
                note: 'เสกมินเนี่ยน Yule Tree เต็มกระดาน + Mixcoatl ลดเกราะเหลือง -54% + Corry ลดเกราะ -30%'
            }
        ]
    }
];
