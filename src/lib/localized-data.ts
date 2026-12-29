import type { AppLang } from "@/lib/preferences";
import {
  CITIZEN_ISSUES,
  EMERGENCY_CONTACTS,
  FACT_CHECKS,
  JOB_NOTICES,
  LIVE_UTILITIES,
  POWER_ALERTS,
  type CitizenIssue,
  type EmergencyContact,
  type FactCheckItem,
  type JobNotice,
  type PowerAlert,
  type UtilityStatus,
} from "@/lib/kathua-data";

export function getLocalizedUtilities(lang: AppLang): UtilityStatus[] {
  if (lang === "en") return LIVE_UTILITIES;
  return [
    {
      id: "nh44",
      label: "NH-44 लखनपुर – सांबा",
      area: "लखनपुर व हाईवे",
      status: "Clear",
      detail: "लखनपुर टोल व रावी पुल के पास दोनों लेन में यातायात सुचारु है।",
      updatedAt: "10 मिनट पहले",
    },
    {
      id: "bani-road",
      label: "बसोहली – बनी मार्ग",
      area: "बसोहली / बनी",
      status: "Caution",
      detail: "किमी 18 के पास मरम्मत कार्य के कारण सिंगल-लेन यातायात; शाम के कोहरे में धीमे चलें।",
      updatedAt: "25 मिनट पहले",
    },
    {
      id: "weather",
      label: "कठुआ व पहाड़ी मौसम",
      area: "संपूर्ण जिला",
      status: "Clear",
      detail: "कठुआ शहर व बनी का ताज़ा तापमान स्वचालित रूप से अपडेट हो रहा है।",
      updatedAt: "लाइव",
    },
    {
      id: "water",
      label: "PHE पेयजल आपूर्ति",
      area: "कठुआ नगर परिषद",
      status: "Alert",
      detail: "पंप मरम्मत के कारण वार्ड 4 और 7 में सुबह की आपूर्ति 1 घंटा विलंबित।",
      updatedAt: "1 घंटा पहले",
    },
  ];
}

export function getLocalizedStatusBadge(
  status: UtilityStatus["status"],
  lang: AppLang
): string {
  if (lang === "en") return status;
  if (status === "Clear") return "सुचारु";
  if (status === "Caution") return "सावधानी";
  return "अलर्ट";
}

export function getLocalizedPowerAlerts(lang: AppLang): PowerAlert[] {
  if (lang === "en") return POWER_ALERTS;
  return [
    {
      feeder: "11kV चक राम चंद फीडर",
      areas: "वार्ड 4, पटेल नगर, पुराना बस अड्डा क्षेत्र",
      timing: "सुबह 7:30 – 10:30 बजे (कल)",
      reason: "निर्धारित लाइन रखरखाव व पेड़ों की छंटाई (PDD)",
    },
    {
      feeder: "33kV हीरानगर – राजबाग लाइन",
      areas: "राजबाग, मरहीन व आसपास के गांव",
      timing: "सुबह 9:00 – दोपहर 12:00 बजे",
      reason: "सबस्टेशन निवारक रखरखाव कार्य",
    },
  ];
}

export function getLocalizedFactChecks(lang: AppLang): FactCheckItem[] {
  if (lang === "en") return FACT_CHECKS;
  return [
    {
      id: "fc-1",
      claim: "मौसम के कारण कल कठुआ के सभी स्कूल बंद रहने का वायरल संदेश।",
      verdict: "AFWAAH",
      explanation:
        "जिला प्रशासन द्वारा स्कूल बंद करने का कोई आदेश जारी नहीं किया गया है। सभी सरकारी व निजी विद्यालय सामान्य समय पर खुलेंगे।",
      verifiedBy: "मुख्य शिक्षा अधिकारी कार्यालय",
    },
    {
      id: "fc-2",
      claim: "GMC कठुआ में शीतकालीन समय-सारणी के अनुसार शाम की OPD पंजीकरण समय में बदलाव।",
      verdict: "SACH",
      explanation:
        "पंजीकरण अद्यतन शीतकालीन रोस्टर के अनुसार होगा। आपातकालीन व ट्रॉमा सेवाएं 24×7 खुली हैं।",
      verifiedBy: "GMC कठुआ परिपत्र",
    },
  ];
}

export function getLocalizedVerdict(
  verdict: FactCheckItem["verdict"],
  lang: AppLang
): string {
  if (lang === "en") {
    if (verdict === "SACH") return "VERIFIED";
    if (verdict === "AFWAAH") return "FALSE";
    return "MISLEADING";
  }
  if (verdict === "SACH") return "सत्य";
  if (verdict === "AFWAAH") return "अफ़वाह";
  return "भ्रामक";
}

export function getLocalizedIssues(lang: AppLang): CitizenIssue[] {
  if (lang === "en") return CITIZEN_ISSUES;
  return [
    {
      id: "AWZ-104",
      title: "वार्ड 9 कॉलेज रोड के पास खराब स्ट्रीट लाइटों से शाम 6 बजे के बाद अंधेरा",
      tehsil: "Kathua City",
      location: "कॉलेज रोड, वार्ड 9",
      category: "स्ट्रीट लाइट",
      status: "Resolved",
      reportedBy: "रोहन एस.",
      reportedAt: "4 दिन पहले",
      summary: "शाम के कोचिंग मार्ग पर 6 एलईडी लाइटें बंद थीं।",
      impactNote: "नगर परिषद टीम ने 72 घंटे में 5 लाइटें व टाइमर स्विच बदल दिए।",
    },
    {
      id: "AWZ-109",
      title: "नगरी अड्डा के पास बंद नाली के कारण सड़क पर जलभराव",
      tehsil: "Nagri",
      location: "मुख्य अड्डा चौक",
      category: "जल निकासी",
      status: "Action Taken",
      reportedBy: "हरप्रीत के.",
      reportedAt: "2 दिन पहले",
      summary: "बाज़ार क्षेत्र में प्लास्टिक कचरे से पुलिया बंद हो गई थी।",
      impactNote: "स्वच्छता दल ने स्थल का निरीक्षण किया; सफाई ट्रॉली निर्धारित।",
    },
    {
      id: "AWZ-112",
      title: "बिलावर बस अड्डा प्रवेश मार्ग पर गड्ढों से स्कूल बसों को परेशानी",
      tehsil: "Billawar",
      location: "बस अड्डा संपर्क मार्ग",
      category: "सड़कें",
      status: "Highlighted",
      reportedBy: "अनीता डी.",
      reportedAt: "14 घंटे पहले",
      summary: "जलभराव वाले गड्ढों के कारण सुबह यातायात जाम की स्थिति।",
    },
    {
      id: "AWZ-115",
      title: "हीरानगर वार्ड 3 में अनियमित पेयजल आपूर्ति समय",
      tehsil: "Hiranagar",
      location: "वार्ड 3, मंदिर गली के पास",
      category: "पेयजल आपूर्ति",
      status: "Reported",
      reportedBy: "संदीप एम.",
      reportedAt: "5 घंटे पहले",
      summary: "पिछले 3 दिनों से अंतिम छोर के घरों में कम दबाव से पानी आ रहा है।",
    },
  ];
}

export function getLocalizedIssueStatus(
  status: CitizenIssue["status"],
  lang: AppLang
): string {
  if (lang === "en") return status;
  if (status === "Resolved") return "समाधान पूर्ण";
  if (status === "Action Taken") return "कार्रवाई जारी";
  if (status === "Highlighted") return "प्रमुखता से उठाया गया";
  return "दर्ज";
}

export function getLocalizedContacts(lang: AppLang): EmergencyContact[] {
  if (lang === "en") return EMERGENCY_CONTACTS;
  return [
    {
      name: "जिला पुलिस नियंत्रण कक्ष",
      department: "कठुआ पुलिस (24×7)",
      phone: "112",
      note: "स्थानीय नियंत्रण कक्ष: 01922-234311",
    },
    {
      name: "GMC व जिला अस्पताल कठुआ",
      department: "आपातकालीन व ट्रॉमा",
      phone: "108",
      note: "निशुल्क एम्बुलेंस व 24×7 आपात सेवा",
    },
    {
      name: "अग्निशमन व आपातकालीन सेवाएं",
      department: "कठुआ स्टेशन",
      phone: "101",
      note: "त्वरित अग्निशमन व बचाव सहायता",
    },
    {
      name: "उपायुक्त कार्यालय आपदा हेल्पलाइन",
      department: "जिला प्रशासन",
      phone: "1077",
      note: "बाढ़, भूस्खलन व सड़क अवरोध सूचना",
    },
    {
      name: "PDD बिजली शिकायत केंद्र",
      department: "विद्युत ग्रिड / फीडर खराबी",
      phone: "1912",
      note: "तार टूटने या ट्रांसफार्मर खराबी की सूचना",
    },
    {
      name: "महिला व बाल हेल्पलाइन",
      department: "सहायता डेस्क",
      phone: "181",
      note: "24×7 गोपनीय सहायता",
    },
  ];
}

export function getLocalizedJobs(lang: AppLang): JobNotice[] {
  if (lang === "en") return JOB_NOTICES;
  return [
    {
      id: "job-1",
      title: "JKSSB कनिष्ठ सहायक व पर्यवेक्षक दस्तावेज़ सत्यापन समय-सारणी",
      org: "जम्मू-कश्मीर सेवा चयन बोर्ड",
      type: "Govt Exam",
      deadline: "15 दिसंबर 2026",
      source: "jkssb.nic.in",
      location: "संपूर्ण जम्मू-कश्मीर",
    },
    {
      id: "job-2",
      title: "इलेक्ट्रिकल टेक्नीशियन व QC ट्रेनी (12 पद)",
      org: "IID गोविंदसर मैन्युफैक्चरिंग यूनिट",
      type: "Local Industrial",
      deadline: "10 दिसंबर 2026",
      source: "जिला रोज़गार शिविर",
      location: "गोविंदसर, कठुआ",
    },
    {
      id: "job-3",
      title: "GDC कठुआ सेमेस्टर प्रायोगिक व आंतरिक मूल्यांकन सूचना",
      org: "राजकीय महाविद्यालय कठुआ",
      type: "College Notice",
      deadline: "08 दिसंबर 2026",
      source: "महाविद्यालय सूचना पट्ट",
      location: "कठुआ शहर",
    },
    {
      id: "job-4",
      title: "लेखा व बिलिंग कार्यकारी (Tally Prime)",
      org: "घाटी औद्योगिक क्षेत्र",
      type: "Local Industrial",
      deadline: "18 दिसंबर 2026",
      source: "सत्यापित नियोक्ता सूचना",
      location: "घाटी, कठुआ",
    },
  ];
}
