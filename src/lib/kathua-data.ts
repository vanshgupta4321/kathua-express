export type Tehsil =
  | "All"
  | "Kathua City"
  | "Hiranagar"
  | "Billawar"
  | "Basohli"
  | "Bani"
  | "Lakhanpur"
  | "Nagri";

export type Category =
  | "All"
  | "Civic"
  | "Highway & Traffic"
  | "Administration"
  | "Education & Jobs"
  | "Weather"
  | "Heritage";

export type LanguageTag = "EN" | "हिन्दी";

export interface TranslatedArticleCopy {
  title: string;
  excerpt: string;
  summaryBullets: [string, string, string];
  body: string[];
  sourceLabel: string;
  publishedAt: string;
  readTime: string;
}

export interface NewsArticle {
  slug: string;
  title: string;
  excerpt: string;
  summaryBullets: [string, string, string];
  body: string[];
  tehsil: Exclude<Tehsil, "All">;
  category: Exclude<Category, "All">;
  language: LanguageTag;
  sourceLabel: string;
  isAutoDrafted?: boolean;
  publishedAt: string;
  readTime: string;
  featured?: boolean;
  accentTone: "crimson" | "emerald" | "amber" | "navy" | "teal";
  image: string;
  imageAlt: string;
  translations: {
    en: TranslatedArticleCopy;
    hi: TranslatedArticleCopy;
  };
}

export interface UtilityStatus {
  id: string;
  label: string;
  area: string;
  status: "Clear" | "Caution" | "Alert";
  detail: string;
  updatedAt: string;
}

export interface PowerAlert {
  feeder: string;
  areas: string;
  timing: string;
  reason: string;
}

export interface FactCheckItem {
  id: string;
  claim: string;
  verdict: "SACH" | "AFWAAH" | "MISLEADING";
  explanation: string;
  verifiedBy: string;
}

export interface CitizenIssue {
  id: string;
  title: string;
  tehsil: Exclude<Tehsil, "All">;
  location: string;
  category: string;
  status: "Reported" | "Highlighted" | "Action Taken" | "Resolved";
  reportedBy: string;
  reportedAt: string;
  summary: string;
  imageUrl?: string | null;
  impactNote?: string;
}

export interface EmergencyContact {
  name: string;
  department: string;
  phone: string;
  note: string;
}

export interface JobNotice {
  id: string;
  title: string;
  org: string;
  type: "Govt Exam" | "Local Industrial" | "College Notice" | "Tender";
  deadline: string;
  source: string;
  location: string;
}

export const TEHSILS: Tehsil[] = [
  "All",
  "Kathua City",
  "Lakhanpur",
  "Hiranagar",
  "Billawar",
  "Basohli",
  "Bani",
  "Nagri",
];

export const CATEGORIES: Category[] = [
  "All",
  "Civic",
  "Highway & Traffic",
  "Administration",
  "Education & Jobs",
  "Weather",
  "Heritage",
];

export const LIVE_UTILITIES: UtilityStatus[] = [
  {
    id: "nh44",
    label: "NH-44 Lakhanpur – Samba",
    area: "Lakhanpur & Highway",
    status: "Clear",
    detail: "Traffic moving smoothly on both tubes near Lakhanpur Toll & Ravi Bridge.",
    updatedAt: "10 mins ago",
  },
  {
    id: "bani-road",
    label: "Basohli – Bani Road",
    area: "Basohli / Bani",
    status: "Caution",
    detail: "Single-lane clearance near Km 18 due to repair work; drive slow in evening fog.",
    updatedAt: "25 mins ago",
  },
  {
    id: "weather",
    label: "Kathua & Hills Weather",
    area: "District Wide",
    status: "Clear",
    detail: "21°C in Kathua City, 11°C in Bani. Light showers possible in upper reaches tonight.",
    updatedAt: "Updated 5:00 PM",
  },
  {
    id: "water",
    label: "PHE Water Supply",
    area: "Kathua Municipal",
    status: "Alert",
    detail: "Morning supply delayed by 1 hour in Wards 4 & 7 due to pump maintenance.",
    updatedAt: "1 hr ago",
  },
];

export const POWER_ALERTS: PowerAlert[] = [
  {
    feeder: "11kV Chak Ram Chand Feeder",
    areas: "Ward 4, Patel Nagar, Old Bus Stand belt",
    timing: "7:30 AM – 10:30 AM (Tomorrow)",
    reason: "Scheduled conductor tightening & tree trimming (PDD)",
  },
  {
    feeder: "33kV Hiranagar – Rajbagh Line",
    areas: "Rajbagh, Marheen & adjoining villages",
    timing: "9:00 AM – 12:00 PM",
    reason: "Substation preventive maintenance",
  },
];

export const FACT_CHECKS: FactCheckItem[] = [
  {
    id: "fc-1",
    claim: "Viral message claiming all Kathua schools are closed tomorrow due to weather.",
    verdict: "AFWAAH",
    explanation:
      "District administration has issued no closure order. All govt and private schools will open as per normal schedule.",
    verifiedBy: "CEO Office / Official Notice Check",
  },
  {
    id: "fc-2",
    claim: "Evening OPD counter timing at GMC Kathua revised for winter schedule.",
    verdict: "SACH",
    explanation:
      "Registration timings follow the updated winter roster. Emergency & Trauma services remain open 24×7.",
    verifiedBy: "GMC Kathua Circular",
  },
];

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    slug: "nh44-lakhanpur-smart-corridor-drainage-upgrade",
    title: "NH-44 Lakhanpur–Kathua Stretch Gets Upgraded Drainage & Reflector Signage Ahead of Winter Fog",
    excerpt:
      "Commuters entering J&K through Lakhanpur will see new solar blinkers, median reflectors, and cleared side drains along accident-prone stretches.",
    summaryBullets: [
      "Solar blinkers & reflective lane markers installed across 14 km from Lakhanpur to Hatli Morh.",
      "Side drains cleared near Chadwal & Kalibari to stop highway waterlogging.",
      "Night commuters advised to maintain lane discipline during early morning fog.",
    ],
    body: [
      "Highway maintenance teams have completed a fresh safety drive along the Lakhanpur–Kathua section of NH-44, targeting stretches that see dense fog between December and January.",
      "According to field engineers, solar warning blinkers and high-visibility cat-eye reflectors have been added near Ujh Bridge approaches, Kalibari junction, and Hatli Morh.",
      "Daily office commuters and inter-state bus operators welcomed the move, noting that faded lane markings near diversion points had earlier caused slowdowns after sunset.",
    ],
    tehsil: "Lakhanpur",
    category: "Highway & Traffic",
    language: "EN",
    sourceLabel: "Verified Field Update",
    publishedAt: "45 mins ago",
    readTime: "30 sec read",
    featured: true,
    accentTone: "crimson",
    image: "/images/kathua-nh44.jpg",
    imageAlt: "NH-44 national highway corridor near Lakhanpur Kathua",
    translations: {
      en: {
        title: "NH-44 Lakhanpur–Kathua Stretch Gets Upgraded Drainage & Reflector Signage Ahead of Winter Fog",
        excerpt:
          "Commuters entering J&K through Lakhanpur will see new solar blinkers, median reflectors, and cleared side drains along accident-prone stretches.",
        summaryBullets: [
          "Solar blinkers & reflective lane markers installed across 14 km from Lakhanpur to Hatli Morh.",
          "Side drains cleared near Chadwal & Kalibari to stop highway waterlogging.",
          "Night commuters advised to maintain lane discipline during early morning fog.",
        ],
        body: [
          "Highway maintenance teams have completed a fresh safety drive along the Lakhanpur–Kathua section of NH-44, targeting stretches that see dense fog between December and January.",
          "According to field engineers, solar warning blinkers and high-visibility cat-eye reflectors have been added near Ujh Bridge approaches, Kalibari junction, and Hatli Morh.",
          "Daily office commuters and inter-state bus operators welcomed the move, noting that faded lane markings near diversion points had earlier caused slowdowns after sunset.",
        ],
        sourceLabel: "Verified Field Update",
        publishedAt: "45 mins ago",
        readTime: "30 sec read",
      },
      hi: {
        title: "सर्दियों के कोहरे से पहले NH-44 लखनपुर–कठुआ हाईवे पर नए रिफ्लेक्टर, सोलर ब्लिंकर और नालियों की सफाई पूरी",
        excerpt:
          "लखनपुर के रास्ते जम्मू-कश्मीर आने वाले यात्रियों को अब दुर्घटना संभावित मोड़ों पर नए सोलर ब्लिंकर, मीडियन रिफ्लेक्टर और साफ ड्रेनेज मिलेंगे।",
        summaryBullets: [
          "लखनपुर से हटली मोड़ तक 14 किमी हिस्से में सोलर ब्लिंकर और चमकने वाले लेन मार्कर लगाए गए।",
          "हाईवे पर जलभराव रोकने के लिए चडवाल और कालीबाड़ी के पास साइड नालियों की सफाई।",
          "सुबह के घने कोहरे में रात के यात्रियों से लेन अनुशासन बनाए रखने की अपील।",
        ],
        body: [
          "हाईवे मेंटेनेंस टीमों ने दिसंबर और जनवरी के घने कोहरे को ध्यान में रखते हुए NH-44 के लखनपुर–कठुआ हिस्से में नया सेफ्टी ड्राइव पूरा कर लिया है।",
          "फील्ड इंजीनियरों के अनुसार, उझ ब्रिज के पास, कालीबाड़ी जंक्शन और हटली मोड़ पर सोलर वार्निंग ब्लिंकर और हाई-विजिबिलिटी कैट-आई रिफ्लेक्टर लगाए गए हैं।",
          "रोजाना सफर करने वाले नौकरीपेशा लोगों और अंतरराज्यीय बस चालकों ने इस कदम का स्वागत किया, क्योंकि पहले शाम ढलते ही धुंधली मार्किंग के कारण जाम लग जाता था।",
        ],
        sourceLabel: "सत्यापित फील्ड अपडेट",
        publishedAt: "45 मिनट पहले",
        readTime: "30 सेकंड पढ़ें",
      },
    },
  },
  {
    slug: "gmc-kathua-digital-opd-token-system-launch",
    title: "GMC Kathua में मरीजों की सुविधा के लिए नया डिजिटल टोकन सिस्टम, लंबी कतारों से मिलेगी राहत",
    excerpt:
      "मेडिकल कॉलेज कठुआ के मुख्य ओपीडी ब्लॉक में अब स्कैन और टोकन डिस्प्ले से बुजुर्गों और दूर-दराज से आने वाले लोगों का समय बचेगा।",
    summaryBullets: [
      "मुख्य ओपीडी रजिस्ट्रेशन काउंटर पर अलग से सीनियर सिटिजन और महिला लाइन शुरू।",
      "डिजिटल स्क्रीन पर लाइव टोकन नंबर दिखेगा, जिससे भीड़ कम होगी।",
      "बनी, बिलावर और बसोहली से आने वाले मरीजों को सुबह जल्दी पर्ची कटवाने में आसानी।",
    ],
    body: [
      "गवर्नमेंट मेडिकल कॉलेज (GMC) कठुआ में रोजाना आने वाले सैकड़ों मरीजों की भीड़ को व्यवस्थित करने के लिए नया डिजिटल टोकन डिस्प्ले शुरू किया गया है।",
      "अस्पताल प्रशासन के अनुसार, इससे बिलावर, बसोहली, हीरानगर और बनी जैसे दूर के इलाकों से आने वाले मरीजों को पर्ची और डॉक्टर के कमरे के बाहर बेवजह इंतजार नहीं करना पड़ेगा।",
      "अधिकारियों ने बताया कि पहले चरण में मेडिसिन और ऑर्थोपेडिक्स विभाग के बाहर डिस्प्ले लगाए गए हैं, और जल्द ही इसे सभी ब्लॉक में लागू किया जाएगा।",
    ],
    tehsil: "Kathua City",
    category: "Civic",
    language: "हिन्दी",
    sourceLabel: "Verified Hospital Update",
    publishedAt: "2 hrs ago",
    readTime: "40 sec read",
    accentTone: "emerald",
    image: "/images/gmc-hospital-real.jpg",
    imageAlt: "Government Medical College Hospital OPD block building",
    translations: {
      en: {
        title: "GMC Kathua Launches Digital OPD Token System to Cut Long Patient Queues",
        excerpt:
          "New scan-and-token displays in GMC Kathua's main OPD block will save time for senior citizens and patients traveling from far-flung tehsils.",
        summaryBullets: [
          "Dedicated queues for senior citizens and women started at the main OPD registration counter.",
          "Live token numbers displayed on digital screens to reduce crowding outside consultation rooms.",
          "Faster morning slip registration for patients traveling from Bani, Billawar, and Basohli.",
        ],
        body: [
          "Government Medical College (GMC) Kathua has introduced a digital token display system to streamline the daily rush of hundreds of outpatient visitors.",
          "According to hospital officials, patients coming from remote areas such as Billawar, Basohli, Hiranagar, and Bani will no longer face long, confusing waits outside registration counters and doctor rooms.",
          "In the first phase, live displays have been installed outside the Medicine and Orthopedics departments, with expansion to all blocks planned shortly.",
        ],
        sourceLabel: "Verified Hospital Update",
        publishedAt: "2 hrs ago",
        readTime: "40 sec read",
      },
      hi: {
        title: "GMC Kathua में मरीजों की सुविधा के लिए नया डिजिटल टोकन सिस्टम, लंबी कतारों से मिलेगी राहत",
        excerpt:
          "मेडिकल कॉलेज कठुआ के मुख्य ओपीडी ब्लॉक में अब स्कैन और टोकन डिस्प्ले से बुजुर्गों और दूर-दराज से आने वाले लोगों का समय बचेगा।",
        summaryBullets: [
          "मुख्य ओपीडी रजिस्ट्रेशन काउंटर पर अलग से सीनियर सिटिजन और महिला लाइन शुरू।",
          "डिजिटल स्क्रीन पर लाइव टोकन नंबर दिखेगा, जिससे भीड़ कम होगी।",
          "बनी, बिलावर और बसोहली से आने वाले मरीजों को सुबह जल्दी पर्ची कटवाने में आसानी।",
        ],
        body: [
          "गवर्नमेंट मेडिकल कॉलेज (GMC) कठुआ में रोजाना आने वाले सैकड़ों मरीजों की भीड़ को व्यवस्थित करने के लिए नया डिजिटल टोकन डिस्प्ले शुरू किया गया है।",
          "अस्पताल प्रशासन के अनुसार, इससे बिलावर, बसोहली, हीरानगर और बनी जैसे दूर के इलाकों से आने वाले मरीजों को पर्ची और डॉक्टर के कमरे के बाहर बेवजह इंतजार नहीं करना पड़ेगा।",
          "अधिकारियों ने बताया कि पहले चरण में मेडिसिन और ऑर्थोपेडिक्स विभाग के बाहर डिस्प्ले लगाए गए हैं, और जल्द ही इसे सभी ब्लॉक में लागू किया जाएगा।",
        ],
        sourceLabel: "सत्यापित अस्पताल अपडेट",
        publishedAt: "2 घंटे पहले",
        readTime: "40 सेकंड पढ़ें",
      },
    },
  },
  {
    slug: "imd-advisory-upper-reaches-bani-sarthal-rain-alert",
    title: "Weather Advisory: Light Rain & Temperature Dip Expected in Bani, Lowang & Sarthal Tonight",
    excerpt:
      "Auto-synced IMD outlook indicates cooler night winds across upper Kathua tehsils while plains remain largely dry.",
    summaryBullets: [
      "Bani & Sarthal night temperatures expected to dip near 5°C–7°C.",
      "No highway closure expected, though morning mist may reduce visibility.",
      "Farmers advised to cover harvested fodder and check irrigation channels.",
    ],
    body: [
      "As per the latest regional weather bulletin, upper reaches of Kathua including Bani, Lowang, and Sarthal may experience brief light showers late tonight followed by crisp morning winds.",
      "Kathua plains, Hiranagar, and Nagri are expected to stay dry with pleasant afternoon sunshine around 21°C.",
      "Travelers heading toward Bani-Basohli early morning are advised to carry warm layers and check our Utility tab before departure.",
    ],
    tehsil: "Bani",
    category: "Weather",
    language: "EN",
    sourceLabel: "IMD Public Feed (Auto-Draft)",
    isAutoDrafted: true,
    publishedAt: "3 hrs ago",
    readTime: "30 sec read",
    accentTone: "navy",
    image: "/images/kathua-bani.jpg",
    imageAlt: "Dhaggar mountain valley in Bani Tehsil Kathua",
    translations: {
      en: {
        title: "Weather Advisory: Light Rain & Temperature Dip Expected in Bani, Lowang & Sarthal Tonight",
        excerpt:
          "Auto-synced IMD outlook indicates cooler night winds across upper Kathua tehsils while plains remain largely dry.",
        summaryBullets: [
          "Bani & Sarthal night temperatures expected to dip near 5°C–7°C.",
          "No highway closure expected, though morning mist may reduce visibility.",
          "Farmers advised to cover harvested fodder and check irrigation channels.",
        ],
        body: [
          "As per the latest regional weather bulletin, upper reaches of Kathua including Bani, Lowang, and Sarthal may experience brief light showers late tonight followed by crisp morning winds.",
          "Kathua plains, Hiranagar, and Nagri are expected to stay dry with pleasant afternoon sunshine around 21°C.",
          "Travelers heading toward Bani-Basohli early morning are advised to carry warm layers and check our Utility tab before departure.",
        ],
        sourceLabel: "IMD Public Feed (Auto-Draft)",
        publishedAt: "3 hrs ago",
        readTime: "30 sec read",
      },
      hi: {
        title: "मौसम अलर्ट: आज रात बनी, लोवांग और सरथल में हल्की बारिश व तापमान में गिरावट की संभावना",
        excerpt:
          "मौसम विभाग (IMD) के ताज़ा पूर्वानुमान के अनुसार कठुआ के ऊपरी पहाड़ी इलाकों में ठंडी हवाएं चलेंगी, जबकि मैदानी इलाके शुष्क रहेंगे।",
        summaryBullets: [
          "बनी और सरथल में रात का तापमान 5°C से 7°C तक नीचे जा सकता है।",
          "सड़क बंद होने की आशंका नहीं, लेकिन सुबह की धुंध से विजिबिलिटी कम हो सकती है।",
          "किसानों को कटा हुआ चारा ढकने और सिंचाई नालियां जांचने की सलाह।",
        ],
        body: [
          "ताज़ा क्षेत्रीय मौसम बुलेटिन के अनुसार, कठुआ के ऊपरी इलाकों — बनी, लोवांग और सरथल में आज देर रात हल्की बारिश और सुबह ठंडी हवाएं चल सकती हैं।",
          "कठुआ शहर, हीरानगर और नगरी के मैदानी इलाकों में मौसम साफ रहने और दोपहर में करीब 21°C तापमान रहने की उम्मीद है।",
          "सुबह बनी–बसोहली मार्ग पर निकलने वाले यात्रियों को गर्म कपड़े रखने और यात्रा से पहले यूटिलिटी टैब देखने की सलाह दी गई है।",
        ],
        sourceLabel: "IMD आधिकारिक फ़ीड",
        publishedAt: "3 घंटे पहले",
        readTime: "30 सेकंड पढ़ें",
      },
    },
  },
  {
    slug: "basohli-pashmina-artisan-craft-exhibition-dates",
    title: "Atal Setu & Basohli Winter Tourism Drive: Local Craft Stalls Open Along Ranjit Sagar Corridor",
    excerpt:
      "Tourism & handicraft wing invites Basohli artisans and weekend visitors as lighting and viewpoint maintenance wrap up near Atal Setu.",
    summaryBullets: [
      "Free stalls allocated for registered Basohli Painting & Pashmina artisans near the heritage corridor.",
      "Fresh safety railing checks and evening viewpoint lighting completed near Atal Setu approach.",
      "Weekend tourist footfall expected to rise across Basohli, Ranjit Sagar Dam, and Purthu beach.",
    ],
    body: [
      "To boost winter tourism and direct market access for local creators, the district tourism and handicraft desk has announced a weekend showcase along the Basohli–Atal Setu corridor.",
      "With scenic views over the Ranjit Sagar reservoir, Atal Setu remains Kathua's most visited landmark — and local artisans from Basohli, Mahanpur, and Billawar will display GI-tagged Basohli art and handwoven woolens.",
      "Artisans can register at the Basohli facilitation desk before December 12 with their artisan ID.",
    ],
    tehsil: "Basohli",
    category: "Heritage",
    language: "EN",
    sourceLabel: "DIPR / Tourism Notice",
    isAutoDrafted: true,
    publishedAt: "5 hrs ago",
    readTime: "35 sec read",
    accentTone: "amber",
    image: "/images/kathua-basohli-atal-setu.jpg",
    imageAlt: "Atal Setu cable-stayed bridge in Basohli Kathua",
    translations: {
      en: {
        title: "Atal Setu & Basohli Winter Tourism Drive: Local Craft Stalls Open Along Ranjit Sagar Corridor",
        excerpt:
          "Tourism & handicraft wing invites Basohli artisans and weekend visitors as lighting and viewpoint maintenance wrap up near Atal Setu.",
        summaryBullets: [
          "Free stalls allocated for registered Basohli Painting & Pashmina artisans near the heritage corridor.",
          "Fresh safety railing checks and evening viewpoint lighting completed near Atal Setu approach.",
          "Weekend tourist footfall expected to rise across Basohli, Ranjit Sagar Dam, and Purthu beach.",
        ],
        body: [
          "To boost winter tourism and direct market access for local creators, the district tourism and handicraft desk has announced a weekend showcase along the Basohli–Atal Setu corridor.",
          "With scenic views over the Ranjit Sagar reservoir, Atal Setu remains Kathua's most visited landmark — and local artisans from Basohli, Mahanpur, and Billawar will display GI-tagged Basohli art and handwoven woolens.",
          "Artisans can register at the Basohli facilitation desk before December 12 with their artisan ID.",
        ],
        sourceLabel: "DIPR / Tourism Notice",
        publishedAt: "5 hrs ago",
        readTime: "35 sec read",
      },
      hi: {
        title: "अटल सेतु व बसोहली विंटर टूरिज्म ड्राइव: रणजीत सागर कॉरिडोर पर खुले स्थानीय शिल्प स्टॉल",
        excerpt:
          "अटल सेतु के पास व्यूपॉइंट लाइटिंग और रेलिंग मेंटेनेंस पूरा होने के बाद पर्यटन व हस्तशिल्प विभाग ने स्थानीय कारीगरों और सैलानियों को आमंत्रित किया है।",
        summaryBullets: [
          "पंजीकृत बसोहली पेंटिंग और पश्मीना कारीगरों को हेरिटेज कॉरिडोर के पास निशुल्क स्टॉल आवंटित।",
          "अटल सेतु अप्रोच पर सेफ्टी रेलिंग जांच और शाम की व्यूपॉइंट लाइटिंग पूरी।",
          "वीकेंड पर बसोहली, रणजीत सागर डैम और पुरथु बीच पर पर्यटकों की संख्या बढ़ने की उम्मीद।",
        ],
        body: [
          "सर्दियों के पर्यटन को बढ़ावा देने और स्थानीय कलाकारों को सीधा बाजार उपलब्ध कराने के लिए जिला पर्यटन व हस्तशिल्प विभाग ने बसोहली–अटल सेतु कॉरिडोर पर वीकेंड प्रदर्शनी की घोषणा की है।",
          "रणजीत सागर झील के मनोरम दृश्य के साथ अटल सेतु कठुआ का सबसे पसंदीदा पर्यटन स्थल है — यहां बसोहली, महानपुर और बिलावर के कारीगर GI-टैग बसोहली कला और ऊनी उत्पाद प्रदर्शित करेंगे।",
          "कारीगर अपने आर्टिजन आईडी के साथ 12 दिसंबर से पहले बसोहली सुविधा डेस्क पर पंजीकरण करा सकते हैं।",
        ],
        sourceLabel: "DIPR / पर्यटन सूचना",
        publishedAt: "5 घंटे पहले",
        readTime: "35 सेकंड पढ़ें",
      },
    },
  },
  {
    slug: "hiranagar-border-irrigation-canal-desilting-drive",
    title: "हीरानगर के सीमावर्ती गांवों में सिंचाई नहर की सफाई शुरू, रबी फसल के लिए किसानों को मिलेगा पूरा पानी",
    excerpt:
      "रबी बुवाई से पहले नहरों में जमा गाद निकालने का काम तेज होने से स्थानीय किसानों ने राहत की सांस ली है।",
    summaryBullets: [
      "हीरानगर और मरहीन बेल्ट की मुख्य डिस्ट्रीब्यूटरी नहरों की जेसीबी से सफाई।",
      "गेहूं और सरसों की पहली सिंचाई के समय अंतिम छोर तक पानी पहुंचाने का लक्ष्य।",
      "किसानों से नहर किनारे कचरा न फेंकने की अपील की गई।",
    ],
    body: [
      "हीरानगर और आसपास के सीमावर्ती गांवों में रबी सीजन की सिंचाई व्यवस्था को दुरुस्त करने के लिए नहरों की डी-सिल्टिंग (गाद सफाई) का काम शुरू कर दिया गया है।",
      "स्थानीय किसानों ने बताया कि पिछले मौसम में झाड़ियों और मिट्टी की वजह से टेल-एंड खेतों तक पानी पहुंचने में दिक्कत आ रही थी।",
      "विभागीय टीम ने भरोसा दिलाया है कि अगले दस दिनों में मुख्य चैनलों की सफाई पूरी कर ली जाएगी।",
    ],
    tehsil: "Hiranagar",
    category: "Administration",
    language: "हिन्दी",
    sourceLabel: "Verified Local Report",
    publishedAt: "Yesterday",
    readTime: "35 sec read",
    accentTone: "teal",
    image: "/images/hiranagar-canal-real.jpg",
    imageAlt: "Irrigation canal and green winter fields in Hiranagar plains",
    translations: {
      en: {
        title: "Irrigation Canal Desilting Begins in Hiranagar Border Villages Ahead of Rabi Crop Season",
        excerpt:
          "Local farmers welcome the rapid clearance of silt from key distributary canals to ensure full water flow for wheat and mustard.",
        summaryBullets: [
          "JCB desilting underway across main distributary canals in Hiranagar and Marheen belt.",
          "Target set to restore full water reach to tail-end farms before first Rabi irrigation.",
          "Department appeals to residents not to dump plastic or waste along canal banks.",
        ],
        body: [
          "To strengthen Rabi season irrigation across Hiranagar and adjoining border villages, the irrigation wing has kicked off a full canal desilting drive.",
          "Local farmers noted that overgrown weeds and accumulated silt had disrupted water supply to tail-end agricultural fields during the previous season.",
          "Field engineers confirmed that cleaning of all primary channels will be wrapped up within the next ten days.",
        ],
        sourceLabel: "Verified Local Report",
        publishedAt: "Yesterday",
        readTime: "35 sec read",
      },
      hi: {
        title: "हीरानगर के सीमावर्ती गांवों में सिंचाई नहर की सफाई शुरू, रबी फसल के लिए किसानों को मिलेगा पूरा पानी",
        excerpt:
          "रबी बुवाई से पहले नहरों में जमा गाद निकालने का काम तेज होने से स्थानीय किसानों ने राहत की सांस ली है।",
        summaryBullets: [
          "हीरानगर और मरहीन बेल्ट की मुख्य डिस्ट्रीब्यूटरी नहरों की जेसीबी से सफाई।",
          "गेहूं और सरसों की पहली सिंचाई के समय अंतिम छोर तक पानी पहुंचाने का लक्ष्य।",
          "किसानों से नहर किनारे कचरा न फेंकने की अपील की गई।",
        ],
        body: [
          "हीरानगर और आसपास के सीमावर्ती गांवों में रबी सीजन की सिंचाई व्यवस्था को दुरुस्त करने के लिए नहरों की डी-सिल्टिंग (गाद सफाई) का काम शुरू कर दिया गया है।",
          "स्थानीय किसानों ने बताया कि पिछले मौसम में झाड़ियों और मिट्टी की वजह से टेल-एंड खेतों तक पानी पहुंचने में दिक्कत आ रही थी।",
          "विभागीय टीम ने भरोसा दिलाया है कि अगले दस दिनों में मुख्य चैनलों की सफाई पूरी कर ली जाएगी।",
        ],
        sourceLabel: "सत्यापित स्थानीय रिपोर्ट",
        publishedAt: "कल",
        readTime: "35 सेकंड पढ़ें",
      },
    },
  },
  {
    slug: "billawar-uiet-campus-skill-drive-youth",
    title: "Youth Skill & Industrial Apprenticeship Camp Announced for Kathua, Billawar & Nagri Graduates",
    excerpt:
      "Over 18 manufacturing units from Ghatti & Govindsar industrial estates to participate in the one-day placement connect.",
    summaryBullets: [
      "Open for ITI, Diploma, and Graduate youth across Kathua district.",
      "Walk-in registration with Aadhaar, academic copies, and 2 passport photos.",
      "Roles include electrical maintenance, quality control, and billing desk.",
    ],
    body: [
      "Aimed at connecting local youth directly with industrial units in IID Govindsar and Ghatti Industrial Estate, a district skill connect camp will be held next week.",
      "Organizers confirmed that 18 local manufacturing, packaging, and pharma units have listed entry-level trainee and technician openings.",
      "Students from GDC Kathua, Billawar, and ITI centres can check full details in the Jobs & Notices section.",
    ],
    tehsil: "Billawar",
    category: "Education & Jobs",
    language: "EN",
    sourceLabel: "District Employment Exchange",
    isAutoDrafted: true,
    publishedAt: "Yesterday",
    readTime: "30 sec read",
    accentTone: "navy",
    image: "/images/kathua-skill-lab-real.jpg",
    imageAlt: "Technical skill training laboratory for Kathua and Billawar youth",
    translations: {
      en: {
        title: "Youth Skill & Industrial Apprenticeship Camp Announced for Kathua, Billawar & Nagri Graduates",
        excerpt:
          "Over 18 manufacturing units from Ghatti & Govindsar industrial estates to participate in the one-day placement connect.",
        summaryBullets: [
          "Open for ITI, Diploma, and Graduate youth across Kathua district.",
          "Walk-in registration with Aadhaar, academic copies, and 2 passport photos.",
          "Roles include electrical maintenance, quality control, and billing desk.",
        ],
        body: [
          "Aimed at connecting local youth directly with industrial units in IID Govindsar and Ghatti Industrial Estate, a district skill connect camp will be held next week.",
          "Organizers confirmed that 18 local manufacturing, packaging, and pharma units have listed entry-level trainee and technician openings.",
          "Students from GDC Kathua, Billawar, and ITI centres can check full details in the Jobs & Notices section.",
        ],
        sourceLabel: "District Employment Exchange",
        publishedAt: "Yesterday",
        readTime: "30 sec read",
      },
      hi: {
        title: "कठुआ, बिलावर और नगरी के युवाओं के लिए स्किल व इंडस्ट्रियल अप्रेंटिसशिप कैंप की घोषणा",
        excerpt:
          "घाटी और गोविंदसर इंडस्ट्रियल एस्टेट की 18 से अधिक मैन्युफैक्चरिंग कंपनियां एक दिवसीय प्लेसमेंट कैंप में हिस्सा लेंगी।",
        summaryBullets: [
          "कठुआ जिले के ITI, डिप्लोमा और ग्रेजुएट युवाओं के लिए खुला अवसर।",
          "आधार, शैक्षणिक प्रमाण-पत्रों की कॉपी और 2 पासपोर्ट फोटो के साथ वॉक-इन रजिस्ट्रेशन।",
          "इलेक्ट्रिकल मेंटेनेंस, क्वालिटी कंट्रोल और बिलिंग डेस्क जैसी पोस्ट पर भर्ती।",
        ],
        body: [
          "स्थानीय युवाओं को सीधे IID गोविंदसर और घाटी इंडस्ट्रियल एस्टेट की औद्योगिक इकाइयों से जोड़ने के लिए अगले सप्ताह जिला स्किल कनेक्ट कैंप आयोजित किया जाएगा।",
          "आयोजकों के अनुसार 18 स्थानीय मैन्युफैक्चरिंग, पैकेजिंग और फार्मा यूनिट्स ने एंट्री-लेवल ट्रेनी और टेक्नीशियन पदों की सूची साझा की है।",
          "GDC कठुआ, बिलावर और ITI संस्थानों के छात्र पूरी जानकारी 'Jobs & Notices' सेक्शन में देख सकते हैं।",
        ],
        sourceLabel: "जिला रोजगार कार्यालय",
        publishedAt: "कल",
        readTime: "30 सेकंड पढ़ें",
      },
    },
  },
];

export const CITIZEN_ISSUES: CitizenIssue[] = [
  {
    id: "AWZ-104",
    title: "Broken street lights near Ward 9 College Road turning dark after 6 PM",
    tehsil: "Kathua City",
    location: "College Road, Ward 9",
    category: "Street Lights",
    status: "Resolved",
    reportedBy: "Rohan S.",
    reportedAt: "4 days ago",
    summary: "6 LED poles were non-functional near evening coaching route.",
    impactNote: "Municipal team replaced 5 fixtures & timer switch within 72 hours.",
  },
  {
    id: "AWZ-109",
    title: "Choked roadside drain causing water stagnation near Nagri Adda",
    tehsil: "Nagri",
    location: "Main Adda Crossing",
    category: "Drainage",
    status: "Action Taken",
    reportedBy: "Harpreet K.",
    reportedAt: "2 days ago",
    summary: "Culvert blocked with plastic waste after recent market rush.",
    impactNote: "Sanitation crew inspected site; desilting trolley scheduled.",
  },
  {
    id: "AWZ-112",
    title: "Potholes near Billawar Bus Stand entry slowing school buses",
    tehsil: "Billawar",
    location: "Bus Stand Approach Road",
    category: "Roads",
    status: "Highlighted",
    reportedBy: "Anita D.",
    reportedAt: "14 hrs ago",
    summary: "Deep water-filled craters creating morning bottleneck.",
  },
  {
    id: "AWZ-115",
    title: "Irregular drinking water timing in Ward 3 Hiranagar",
    tehsil: "Hiranagar",
    location: "Ward 3, Near Mandir Lane",
    category: "Water Supply",
    status: "Reported",
    reportedBy: "Sandeep M.",
    reportedAt: "5 hrs ago",
    summary: "Low pressure reported for last 3 days in tail-end houses.",
  },
];

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    name: "District Police Control Room",
    department: "Kathua Police (24×7)",
    phone: "112",
    note: "Also 01922-234311 for local control desk",
  },
  {
    name: "GMC & District Hospital Kathua",
    department: "Emergency & Trauma",
    phone: "108",
    note: "Free Ambulance & 24×7 Casualty",
  },
  {
    name: "Fire & Emergency Services",
    department: "Kathua Station",
    phone: "101",
    note: "Immediate fire & rescue response",
  },
  {
    name: "DC Office Disaster Helpline",
    department: "District Administration",
    phone: "1077",
    note: "Flood, landslide & road block alerts",
  },
  {
    name: "PDD Electricity Complaint",
    department: "Power Grid / Feeder Fault",
    phone: "1912",
    note: "Report wire snap or transformer fault",
  },
  {
    name: "Women & Child Helpline",
    department: "Support Desk",
    phone: "181",
    note: "24×7 confidential assistance",
  },
];

export const JOB_NOTICES: JobNotice[] = [
  {
    id: "job-1",
    title: "JKSSB Junior Assistant & Supervisor Document Verification Schedule",
    org: "J&K Services Selection Board",
    type: "Govt Exam",
    deadline: "15 Dec 2026",
    source: "jkssb.nic.in",
    location: "J&K Wide",
  },
  {
    id: "job-2",
    title: "Electrical Technician & QC Trainee (12 Openings)",
    org: "IID Govindsar Manufacturing Unit",
    type: "Local Industrial",
    deadline: "10 Dec 2026",
    source: "District Employment Camp",
    location: "Govindsar, Kathua",
  },
  {
    id: "job-3",
    title: "GDC Kathua Semester Practical & Internal Assessment Notice",
    org: "Govt Degree College Kathua",
    type: "College Notice",
    deadline: "08 Dec 2026",
    source: "College Notice Board",
    location: "Kathua City",
  },
  {
    id: "job-4",
    title: "Accounts & Billing Executive (Tally Prime)",
    org: "Ghatti Industrial Estate",
    type: "Local Industrial",
    deadline: "18 Dec 2026",
    source: "Verified Employer Post",
    location: "Ghatti, Kathua",
  },
];

export function getArticleBySlug(slug: string): NewsArticle | undefined {
  return NEWS_ARTICLES.find((a) => a.slug === slug);
}

export function getLocalizedArticle(
  article: NewsArticle,
  lang: "en" | "hi"
): NewsArticle {
  const copy = article.translations[lang];
  return {
    ...article,
    title: copy.title,
    excerpt: copy.excerpt,
    summaryBullets: copy.summaryBullets,
    body: copy.body,
    sourceLabel: copy.sourceLabel,
    publishedAt: copy.publishedAt,
    readTime: copy.readTime,
    language: lang === "hi" ? "हिन्दी" : "EN",
  };
}
