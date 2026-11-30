/* MetroMitra AI — prototype transit data (Pune Metro, schematic).
   Stations and colours follow the real Purple, Pink and Aqua corridors.
   Coordinates are a hand-made schematic for the demo map, not geography. */

window.METRO_DATA = {
  city: "Pune",
  lastUpdated: "Prototype dataset · Nov 2026",
  lines: [
    {
      id: "purple",
      color: "#7c4dff",
      names: { en: "Purple Line", hi: "पर्पल लाइन", mr: "जांभळी मार्गिका" },
      stations: [
        { id: "pcmc", en: "PCMC Bhavan", dev: "पीसीएमसी भवन" },
        { id: "sant-tukaram", en: "Sant Tukaram Nagar", dev: "संत तुकाराम नगर" },
        { id: "bhosari", en: "Bhosari", dev: "भोसरी" },
        { id: "kasarwadi", en: "Kasarwadi", dev: "कासारवाडी" },
        { id: "phugewadi", en: "Phugewadi", dev: "फुगेवाडी" },
        { id: "dapodi", en: "Dapodi", dev: "दापोडी" },
        { id: "bopodi", en: "Bopodi", dev: "बोपोडी" },
        { id: "khadki", en: "Khadki", dev: "खडकी" },
        { id: "range-hills", en: "Range Hills", dev: "रेंज हिल्स" },
        { id: "shivajinagar", en: "Shivajinagar", dev: "शिवाजीनगर" },
        { id: "civil-court", en: "Civil Court", dev: "सिविल कोर्ट" },
        { id: "budhwar-peth", en: "Budhwar Peth", dev: "बुधवार पेठ" },
        { id: "mandai", en: "Mandai", dev: "मंडई" },
        { id: "swargate", en: "Swargate", dev: "स्वारगेट" }
      ]
    },
    {
      id: "pink",
      color: "#f0509b",
      names: { en: "Pink Line", hi: "पिंक लाइन", mr: "गुलाबी मार्गिका" },
      stations: [
        { id: "vanaz", en: "Vanaz", dev: "वनाझ" },
        { id: "anand-nagar", en: "Anand Nagar", dev: "आनंद नगर" },
        { id: "ideal-colony", en: "Ideal Colony", dev: "आयडियल कॉलनी" },
        { id: "nal-stop", en: "Nal Stop", dev: "नळ स्टॉप" },
        { id: "garware-college", en: "Garware College", dev: "गरवारे कॉलेज" },
        { id: "deccan", en: "Deccan Gymkhana", dev: "डेक्कन जिमखाना" },
        { id: "sambhaji-udyan", en: "Chhatrapati Sambhaji Udyan", dev: "छत्रपती संभाजी उद्यान" },
        { id: "pmc", en: "PMC", dev: "पीएमसी" },
        { id: "civil-court", en: "Civil Court", dev: "सिविल कोर्ट" },
        { id: "mangalwar-peth", en: "Mangalwar Peth", dev: "मंगळवार पेठ" },
        { id: "pune-station", en: "Pune Railway Station", dev: "पुणे रेल्वे स्टेशन" },
        { id: "ruby-hall", en: "Ruby Hall Clinic", dev: "रुबी हॉल क्लिनिक" },
        { id: "bund-garden", en: "Bund Garden", dev: "बंड गार्डन" },
        { id: "yerawada", en: "Yerawada", dev: "येरवडा" },
        { id: "kalyani-nagar", en: "Kalyani Nagar", dev: "कल्याणी नगर" },
        { id: "ramwadi", en: "Ramwadi", dev: "रामवाडी" }
      ]
    },
    {
      id: "aqua",
      color: "#22c8e0",
      names: { en: "Aqua Line", hi: "एक्वा लाइन", mr: "एक्वा मार्गिका" },
      note: { en: "Phase 1 · demo data", hi: "फेज 1 · डेमो डेटा", mr: "फेज १ · डेमो डेटा" },
      stations: [
        { id: "civil-court", en: "Civil Court", dev: "सिविल कोर्ट" },
        { id: "shivajinagar", en: "Shivajinagar", dev: "शिवाजीनगर" },
        { id: "ganeshkhind", en: "Ganeshkhind", dev: "गणेशखिंड" },
        { id: "sppu", en: "SPPU", dev: "सावित्रीबाई फुले पुणे विद्यापीठ" },
        { id: "pashan", en: "Pashan", dev: "पाषाण" },
        { id: "baner", en: "Baner", dev: "बाणेर" },
        { id: "balewadi", en: "Balewadi", dev: "बालेवाडी" },
        { id: "mahalunge", en: "Mahalunge", dev: "म्हाळुंगे" },
        { id: "hinjawadi-ph1", en: "Hinjawadi Phase 1", dev: "हिंजवडी फेज १" },
        { id: "hinjawadi-ph2", en: "Hinjawadi Phase 2", dev: "हिंजवडी फेज २" },
        { id: "hinjawadi-ph3", en: "Hinjawadi Phase 3", dev: "हिंजवडी फेज ३" }
      ]
    }
  ],

  /* Schematic map coordinates [x, y] on a 880 x 250 canvas. */
  map: {
    pcmc: [60, 70], "sant-tukaram": [106, 70], bhosari: [152, 70], kasarwadi: [198, 70],
    phugewadi: [244, 70], dapodi: [290, 70], bopodi: [336, 70], khadki: [382, 70],
    "range-hills": [428, 70], shivajinagar: [474, 70], "civil-court": [520, 70],
    "budhwar-peth": [566, 70], mandai: [612, 70], swargate: [658, 70],

    vanaz: [200, 150], "anand-nagar": [240, 150], "ideal-colony": [280, 150],
    "nal-stop": [320, 150], "garware-college": [360, 150], deccan: [400, 150],
    "sambhaji-udyan": [440, 150], pmc: [480, 150],
    "mangalwar-peth": [560, 150], "pune-station": [600, 150], "ruby-hall": [640, 150],
    "bund-garden": [680, 150], yerawada: [720, 150], "kalyani-nagar": [760, 150],
    ramwadi: [800, 150],

    ganeshkhind: [428, 40], sppu: [383, 40], pashan: [338, 40], baner: [293, 40],
    balewadi: [248, 40], mahalunge: [203, 40], "hinjawadi-ph1": [158, 40],
    "hinjawadi-ph2": [112, 40], "hinjawadi-ph3": [66, 40]
  },

  /* Polylines used to draw each corridor on the schematic map. */
  mapPaths: {
    purple: "M 60 70 L 658 70",
    pink: "M 200 150 L 800 150",
    aqua: "M 520 70 L 474 70 C 452 70 446 40 428 40 L 66 40"
  },

  /* Station exits — mirrors what Gemini reads off an exit board. */
  exits: {
    "civil-court": [
      { code: "A", en: "Civil Court / District Court", dev: "सिविल कोर्ट / जिल्हा न्यायालय" },
      { code: "B", en: "Budhwar Peth market", dev: "बुधवार पेठ बाजार" },
      { code: "C", en: "PMPML bus stop & auto stand", dev: "पीएमपीएमएल बस थांबा व रिक्षा स्टँड" }
    ],
    shivajinagar: [
      { code: "A", en: "Shivajinagar bus terminus", dev: "शिवाजीनगर बस स्थानक" },
      { code: "B", en: "JM Road / FC College", dev: "जेएम रोड / एफसी कॉलेज" },
      { code: "C", en: "Collector Office", dev: "जिल्हाधिकारी कार्यालय" }
    ],
    deccan: [
      { code: "A", en: "Deccan Gymkhana chowk", dev: "डेक्कन जिमखाना चौक" },
      { code: "B", en: "FC Road shopping street", dev: "एफसी रोड" }
    ],
    swargate: [
      { code: "A", en: "Swargate ST & PMPML terminus", dev: "स्वारगेट एसटी व पीएमपीएमएल स्थानक" },
      { code: "B", en: "Mandai market", dev: "मंडई बाजार" }
    ],
    "pune-station": [
      { code: "A", en: "Pune Railway Station (PF 1)", dev: "पुणे रेल्वे स्टेशन (फलाट १)" },
      { code: "B", en: "ST Depot / taxi stand", dev: "एसटी डेपो / टॅक्सी स्टँड" }
    ],
    "hinjawadi-ph1": [
      { code: "A", en: "Hinjawadi IT Park Gate 1", dev: "हिंजवडी आयटी पार्क गेट १" },
      { code: "B", en: "Phase 1 residential / Bhumkar chowk", dev: "फेज १ निवासी / भुमकर चौक" }
    ],
    ramwadi: [
      { code: "A", en: "Ramwadi / Kharadi road", dev: "रामवाडी / खराडी रोड" },
      { code: "B", en: "PMPML bus stop", dev: "पीएमपीएमएल बस थांबा" }
    ]
  },

  /* Last-mile options, keyed by station. Anything missing gets a generic set. */
  lastMile: {
    swargate: [
      { mode: "walk", mins: 4, fare: "Free", en: "Exit A → Swargate bus terminus, 350 m", dev: "एक्झिट A → स्वारगेट बस स्थानक, ३५० मी" },
      { mode: "bus", mins: 12, fare: "₹10", en: "PMPML routes 2, 11, 34 from terminus", dev: "पीएमपीएमएल मार्ग २, ११, ३४" },
      { mode: "auto", mins: 6, fare: "₹45", en: "Auto stand outside Exit A", dev: "एक्झिट A बाहेर रिक्षा स्टँड" }
    ],
    "pune-station": [
      { mode: "walk", mins: 2, fare: "Free", en: "Exit A → Pune Railway Station PF 1", dev: "एक्झिट A → पुणे रेल्वे स्टेशन फलाट १" },
      { mode: "auto", mins: 5, fare: "₹40", en: "Prepaid auto booth at Exit B", dev: "एक्झिट B प्रीपेड रिक्षा बूथ" }
    ],
    "civil-court": [
      { mode: "walk", mins: 3, fare: "Free", en: "Exit C → PMPML stop, 200 m", dev: "एक्झिट C → पीएमपीएमएल थांबा, २०० मी" },
      { mode: "auto", mins: 4, fare: "₹35", en: "Auto stand at Exit C", dev: "एक्झिट C रिक्षा स्टँड" }
    ],
    deccan: [
      { mode: "walk", mins: 2, fare: "Free", en: "Exit B → FC Road shopping street", dev: "एक्झिट B → एफसी रोड" },
      { mode: "bus", mins: 9, fare: "₹10", en: "PMPML routes 4, 17 to JM Road", dev: "पीएमपीएमएल मार्ग ४, १७" }
    ],
    "hinjawadi-ph1": [
      { mode: "walk", mins: 6, fare: "Free", en: "Exit A → IT Park Gate 1, 600 m", dev: "एक्झिट A → आयटी पार्क गेट १, ६०० मी" },
      { mode: "bus", mins: 11, fare: "₹15", en: "PMPML feeder to Phase 2 & 3", dev: "पीएमपीएमएल फीडर फेज २ व ३" },
      { mode: "auto", mins: 7, fare: "₹70", en: "Shared auto from Exit B", dev: "एक्झिट B शेअर रिक्षा" }
    ],
    "kalyani-nagar": [
      { mode: "walk", mins: 5, fare: "Free", en: "Exit A → Kalyani Nagar main road", dev: "एक्झिट A → कल्याणी नगर मुख्य रस्ता" },
      { mode: "auto", mins: 5, fare: "₹50", en: "Auto from station forecourt", dev: "स्टेशन परिसरातून रिक्षा" }
    ],
    ramwadi: [
      { mode: "walk", mins: 3, fare: "Free", en: "Exit A → Ramwadi chowk", dev: "एक्झिट A → रामवाडी चौक" },
      { mode: "bus", mins: 10, fare: "₹10", en: "PMPML routes 98, 132 to Kharadi", dev: "पीएमपीएमएल मार्ग ९८, १३२" }
    ],
    sppu: [
      { mode: "walk", mins: 4, fare: "Free", en: "Exit B → SPPU main gate", dev: "एक्झिट B → विद्यापीठ मुख्य प्रवेशद्वार" },
      { mode: "auto", mins: 6, fare: "₹45", en: "Auto to Pashan / Baner road", dev: "पाषाण / बाणेर रस्ता रिक्षा" }
    ],
    vanaz: [
      { mode: "walk", mins: 3, fare: "Free", en: "Exit A → Paud Road bus stop", dev: "एक्झिट A → पौड रोड बस थांबा" },
      { mode: "auto", mins: 6, fare: "₹40", en: "Auto to Kothrud depot", dev: "कोथरूड डेपो रिक्षा" }
    ]
  }
};
