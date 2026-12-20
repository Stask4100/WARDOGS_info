// Простір імен сайту (не чіпай)
window.WD = window.WD || { data: {} };

// =====================================================================
// СПОРЯДЖЕННЯ. Патч 0.3.3. Джерело: wardogs.tools/database/equipment
// =====================================================================
// [назва, категорія, роль, рівень, ціна за життя, ціна розблокування, вага кг]
// Роль: Medic / Support / Recon / Infantry (будь-яка піхотна роль) / "" (без вимог)
WD.data.equipment = [
  // Медицина
  ["Bandage",                    "Медицина",    "",         0,   180,      0, .08],
  ["Field Resuscitator",         "Медицина",    "Medic",    2,   425,  10000, .39],
  ["Individual First Aid Kit",   "Медицина",    "Medic",   10,   750,  25000, .16],
  ["Medical Bag",                "Медицина",    "Medic",   14,  1800,  50000, 3.45],
  ["Adrenaline Pen",             "Медицина",    "Medic",   17,   250,  25000, .06],
  ["Defibrillator",              "Медицина",    "Medic",   22,  1600, 110000, 2.6],
  ["Medium Tac Vest",            "Розвантаження","Medic",   5,   250,  10000, 1.65],
  ["Large Tac Vest",             "Розвантаження","Medic",  12,   400,  25000, 3.6],
  ["M18 Smoke: White",           "Гранати",     "Medic",    5,   100,   7500, .54],
  ["M18 Smoke: Black",           "Гранати",     "Medic",   23,   100,  15000, .54],
  // Support
  ["Light Drill",                "Інструменти", "Support",  1,   600,  10000, 1.5],
  ["Field Backpack",             "Рюкзаки",     "Support",  2,   650,  20000, .8],
  ["Medium Hammer",              "Інструменти", "Support",  3,   800,  25000, 1.23],
  ["Operator Backpack",          "Рюкзаки",     "Support",  7,   800,  25000, .88],
  ["Assault Backpack",           "Рюкзаки",     "Support", 12,  1200,  50000, 1.3],
  ["Large Hammer",               "Інструменти", "Support", 14,  2400,  75000, 3.18],
  ["Ruck Backpack",              "Рюкзаки",     "Support", 21,  1600, 100000, 1.5],
  ["AT Mine",                    "Вибухівка",   "Support", 25,   650,  75000, 8.6],
  ["Gunner Backpack + Sling",    "Рюкзаки",     "Support", 25,  2400, 125000, 1.5],
  ["Heavy Drill",                "Інструменти", "Support", 28,  1300,  50000, 6.9],
  ["Arsenal Backpack + 2 Slings","Рюкзаки",     "Support", 40,  4000, 175000, 1.5],
  // Recon
  ["Binoculars",                 "Розвідка",    "",         0,   180,      0, .3],
  ["Monocular",                  "Розвідка",    "Recon",    2,   350,   7500, .28],
  ["Range Finder",               "Розвідка",    "Recon",    8,  1450,  25000, .23],
  ["Claymore",                   "Вибухівка",   "Recon",   23,   900,  90000, 1.6],
  ["Ghillie Body Suit",          "Маскування",  "Recon",   26,  3000,  80000, 1.5],
  ["Ghillie Headwear",           "Маскування",  "Recon",   26,  2500,  60000, 1],
  ["Ghillie Body Suit (Dead)",   "Маскування",  "Recon",   50,  3500, 100000, 1.5],
  ["Ghillie Headwear (Dead)",    "Маскування",  "Recon",   50,  2800,  80000, 1],
  // Піхота загалом
  ["Level 1 Armor",              "Броня",       "Infantry", 4,   400,  10000, 3],
  ["Level 1 Helmet",             "Броня",       "Infantry", 4,   200,   7500, 1],
  ["C4 Charge",                  "Вибухівка",   "Infantry", 5,   250,      0, .57],
  ["Remote Detonator",           "Вибухівка",   "Infantry", 5,   650,  15000, .02],
  ["Molotov Cocktail",           "Гранати",     "Infantry", 8,   240,  12500, .99],
  ["Level 2 Armor",              "Броня",       "Infantry",14,  1000,  50000, 4.5],
  ["Level 2 Helmet",             "Броня",       "Infantry",14,   500,  37500, 1.6],
  ["Sport Parachute",            "Парашути",    "Infantry",15,  2250,  25000, 0],
  ["Level 3 Armor",              "Броня",       "Infantry",32,  2500, 100000, 10.5],
  ["Level 3 Helmet",             "Броня",       "Infantry",32,  2000,  75000, 3],
  ["Level 4 Armor",              "Броня",       "Infantry",40,  5000, 200000, 18],
  ["Level 4 Helmet",             "Броня",       "Infantry",40,  4500, 150000, 4.5],
  // Без вимог
  ["M67 Frag Grenade",           "Гранати",     "",         0,   200,      0, .4],
  ["Small Hammer",               "Інструменти", "",         0,   100,      0, .32],
  ["Wrench",                     "Інструменти", "",         0,   180,      0, 1],
  ["Small Tac Vest",             "Розвантаження","",        0,   100,      0, .82],
  ["Scout Backpack",             "Рюкзаки",     "",         0,   350,      0, .5],
  ["Medium Backpack + Sling",    "Рюкзаки",     "",         0,  1400,      0, 4],
  ["Basic Parachute",            "Парашути",    "",         0,  1250,      0, 0],
  ["Forward Operating Base",     "Логістика",   "",         0,  7500,      0, 6.5],
  ["Improvised Explosive Device","Вибухівка",   "",         0,   300,      0, .2],
  ["Halligan Bar",               "Інструменти", "",         0,   885,      0, 2.8],
  ["40L Fuel Canister",          "Логістика",   "",         0,   150,      0, 5],
  ["Pilot Helmet",               "Броня",       "",         0,  6400,      0, 1],
  ["Tank Helmet",                "Броня",       "",         0,  5000,      0, 1]
];
