// Простір імен сайту (не чіпай)
window.WD = window.WD || { data: {} };

// =====================================================================
// КАРТИ. Джерело: xgamingserver.com, патчноути Season 3
// =====================================================================
// dist — типова дистанція бою, яку кнопка підставляє в калькулятор урону
// key — назва картинки в папці maps/ (maps/bakurani.jpg, .png або .webp)
// play — розмір ігрової зони, км
// points — вежі й бази: [тип, назва, X, Y] у одиницях карти (1 = 100 м, Y рахується знизу вгору)
//          Джерело координат: qrts.ru/en/games/wardogs/maps
// Уся карта — квадрат 16.384 × 16.384 км (163.84 одиниці), сітка 16 × 16 по 1.024 км
WD.data.maps = [
  {
    n: "Bakurani", key: "bakurani", play: "11.0 × 11.0 км",
    points: [["tower","Вежа 1",80.49,69.84],["tower","Вежа 2",77.17,69.99],["tower","Вежа 3",77.16,73.43],["tower","Вежа 4",83.61,72.84],["tower","Вежа 5",82.20,68.41],["Valkyra","База Valkyra",118.37,70.49],["Manticore","База Manticore",39.68,77.48],["Lonestar","База Lonestar",87.06,32.72]],
    reg: "Кавказ, гірська долина", size: "найменша", towers: "7 + 4 покинуті", range: "середня й далека", dist: 600,
    zones: [
      ["Центральний пояс", "Hill Town, Apartments, Residential, Market Swamp, Bridge Hill"],
      ["Соняшникові поля", "Sunflower Church, Center, Tower, House, North і South — відкрито, далекі дистанції"],
      ["Лісопилка", "Lumberyard North/South/House, Lumber Farmlands, Lumber Hills — багато укриттів"],
      ["Висоти", "Green Mountain, Hillside Top і Houses, Apartment Hillside, West Hill Woods"],
      ["Орієнтири", "Containers and Factory, Water Silos, Forest Quarry, Red Sunflower Fields"]
    ],
    tips: [
      "Тримай висоти: з гір і схилів видно всю долину.",
      "Соняшникові поля без диму — пастка, переходь їх під прикриттям.",
      "Бери автомат або DMR із прицілом 2.5–4×."
    ]
  },
  {
    n: "Ozeti", key: "ozeti", play: "8.5 × 7.8 км",
    points: [["tower","Вежа 1",95.80,62.82],["tower","Вежа 2",100.37,59.23],["tower","Вежа 3",104.49,63.71],["tower","Вежа 4",100.62,67.64],["Valkyra","База Valkyra",137.88,67.26],["Manticore","База Manticore",68.42,87.86],["Lonestar","База Lonestar",83.68,31.04]],
    reg: "Європа, передмістя й села", size: "≈ у 4 рази більша за Bakurani", towers: "4", range: "змішана", dist: 400,
    zones: [
      ["Стадіон (CQB)", "Stadium, Stadium Front, Parking, Garages"],
      ["Церква на пагорбі", "Hillside Church 1–6, Church Top — висота над містом"],
      ["Центр", "Apartments, Apartment Garages, Shops 1–2, Pool, Industrial, Lumberyard"],
      ["Житлові квартали", "Residential 1–9"],
      ["Відкриті поля", "Farm 1–9, Grassland, Deforested — фермами лише проходять"]
    ],
    tips: [
      "На початку займай стадіон і церкву на пагорбі.",
      "Ферми — це коридор, а не позиція: плануй ротації заздалегідь.",
      "Добре працює універсал: M4 або T-21 з 2× і запасний ПП."
    ]
  },
  {
    n: "Zestafona", key: "zestafona", play: "10.5 × 9.1 км",
    points: [["tower","Вежа 1",68.60,104.15],["tower","Вежа 2",72.89,105.07],["tower","Вежа 3",70.17,100.17],["Valkyra","База Valkyra",38.90,124.86],["Manticore","База Manticore",105.05,115.29],["Lonestar","База Lonestar",68.24,66.32]],
    reg: "Північна Америка, залізничний вузол", size: "≈ у 4 рази більша за Bakurani", towers: "3 + 2 водонапірні", range: "близька", dist: 150,
    zones: [
      ["Лабіринт складів (CQB)", "Warehouses 1–8, Brick Warehouses 1–3, Warehouse Small"],
      ["Важка промисловість", "Factory Large 1–2, Import Scrap, Shipping Exports"],
      ["Залізниця", "Train Tracks, Train Shed 1–2, Bus Depot — найшвидший шлях через промзону"],
      ["Висоти", "Offices 1–3, Apartments, Water Tower 1–2, Tower 1–3"],
      ["Зовнішнє кільце", "Farmland 1–7, Forest 1–13, Bridge"]
    ],
    tips: [
      "У центр складів бери ПП або дробовик.",
      "Тримай кут на коліях: там усі перебігають.",
      "З водонапірних веж контролюється пів промзони."
    ]
  },
  {
    n: "Sabatulo", key: "sabatulo", play: "невідомо",
    points: [],
    reg: "Перше міське поле бою (Season 3)", size: "місто", towers: "невідомо", range: "близька", dist: 150,
    zones: [
      ["Лікарня", "Центральний орієнтир міста"],
      ["Басейн", "Відкритий простір серед забудови"],
      ["Електростанція", "Промисловий район"],
      ["Набережна", "Річкова лінія через місто"],
      ["Багатоповерхівки", "Будинки, що руйнуються, і позиції на дахах"]
    ],
    tips: [
      "Карта зроблена під ближній бій і вертикальність: стріляють з дахів і вікон.",
      "Будинки руйнуються, тому укриття в квартирі не вічне.",
      "Короткий магазин і швидке прицілювання тут важливіші за дальність."
    ]
  }
];
