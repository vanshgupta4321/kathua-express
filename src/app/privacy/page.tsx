"use client";

import Link from "next/link";
import { ArrowLeft, Cookie, Database, Lock, Mail, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useLanguage } from "@/lib/preferences";

export default function PrivacyPolicyPage() {
  const { lang } = useLanguage();
  const isHi = lang === "hi";

  const sections = isHi
    ? [
        {
          icon: Database,
          title: "1. हम कौन-सी जानकारी एकत्र करते हैं",
          body: "द कठुआ एक्सप्रेस पढ़ने के लिए आपको किसी अकाउंट या लॉगिन की ज़रूरत नहीं है। यदि आप 'आवाज़' (नागरिक शिकायत) फ़ॉर्म के ज़रिए कोई रिपोर्ट भेजते हैं, तो केवल आपके द्वारा साझा की गई जानकारी (शीर्षक, क्षेत्र, विवरण और वैकल्पिक फोटो) संपादकीय समीक्षा के लिए उपयोग की जाती है।",
        },
        {
          icon: Cookie,
          title: "2. लोकल स्टोरेज और कुकीज़",
          body: "हम केवल आपकी पसंद याद रखने के लिए ब्राउज़र के लोकल स्टोरेज का उपयोग करते हैं — जैसे भाषा (EN/हिंदी), डार्क/लाइट थीम, चुनी हुई तहसील और सहेजी गई खबरें। हम किसी भी विज्ञापन ट्रैकिंग कुकी का उपयोग नहीं करते।",
        },
        {
          icon: ShieldCheck,
          title: "3. डेटा सुरक्षा और होस्टिंग",
          body: "हमारा डेटाबेस और अधिकृत संपादक लॉगिन Supabase पर सुरक्षित रूप से होस्ट है (Row Level Security और एन्क्रिप्टेड HTTPS कनेक्शन के साथ)। केवल अधिकृत संपादक ही सामग्री प्रकाशित या संशोधित कर सकते हैं।",
        },
        {
          icon: Lock,
          title: "4. बाहरी लिंक और तीसरे पक्ष के स्रोत",
          body: "हमारी कुछ खबरों और नौकरी अपडेट में आधिकारिक सरकारी पोर्टल (जैसे DIPR, PIB, JKSSB) या मूल समाचार स्रोतों के बाहरी लिंक हो सकते हैं। उन वेबसाइटों की गोपनीयता नीति के लिए वे स्वयं ज़िम्मेदार हैं।",
        },
        {
          icon: Mail,
          title: "5. संपर्क और सुधार अनुरोध",
          body: "यदि आपको किसी खबर में सुधार करवाना है या अपनी किसी गोपनीयता चिंता पर संपर्क करना है, तो आप हमारे संपादकीय पृष्ठ के माध्यम से या न्यूज़ डेस्क से संपर्क कर सकते हैं।",
        },
      ]
    : [
        {
          icon: Database,
          title: "1. Information We Collect",
          body: "You do not need an account or login to read The Kathua Express. When you voluntarily submit a civic issue or news tip through the Awaaz form, only the details you choose to provide (headline, tehsil, description, and optional photo) are processed for editorial verification.",
        },
        {
          icon: Cookie,
          title: "2. Local Storage & Cookies",
          body: "We use browser local storage solely to remember your reading preferences — including language (EN/Hindi), dark/light theme, preferred tehsil, and saved stories. We do not use third-party advertising trackers or sell visitor data.",
        },
        {
          icon: ShieldCheck,
          title: "3. Data Security & Storage",
          body: "Our backend database, media storage, and restricted editor authentication are hosted securely on Supabase with HTTPS encryption and strict Row Level Security (RLS). Only authorized editors can publish, edit, or delete content.",
        },
        {
          icon: Lock,
          title: "4. External Links & Official Sources",
          body: "Some news stories, advisories, and job alerts link to official government portals (such as DIPR J&K, PIB, and JKSSB) or original publishers. Once you leave The Kathua Express, the privacy practices of those external sites apply.",
        },
        {
          icon: Mail,
          title: "5. Corrections & Privacy Requests",
          body: "We may update this Privacy Policy as new features are introduced. For corrections, takedown requests, or privacy-related questions, please reach out through our Editorial Policy or Awaaz desk.",
        },
      ];

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-6 sm:p-8 space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C81E1E] dark:text-red-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isHi ? "मुख्य पृष्ठ पर लौटें" : "Back to Home"}
          </Link>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            {isHi ? "गोपनीयता एवं विश्वास" : "Privacy & Trust"}
          </div>
          <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white">
            {isHi ? "गोपनीयता नीति (Privacy Policy)" : "Privacy Policy"}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
            {isHi
              ? "द कठुआ एक्सप्रेस आपकी गोपनीयता का सम्मान करता है। नीचे सरल शब्दों में बताया गया है कि हम आपकी जानकारी कैसे सुरक्षित रखते हैं।"
              : "The Kathua Express respects your privacy. Here is a clear, plain-language overview of how we handle visitor data and keep the platform safe."}
          </p>
          <p className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 pt-1">
            {isHi ? "अंतिम अपडेट: दिसंबर 2026" : "Last updated: December 2026"}
          </p>
        </header>

        <div className="space-y-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.title}
                className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 space-y-2"
              >
                <h2 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#C81E1E] dark:text-red-400 shrink-0" />
                  {section.title}
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {section.body}
                </p>
              </section>
            );
          })}
        </div>

        <div className="bg-gray-50 dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">
            {isHi
              ? "हमारी संपादकीय नीतियाँ और फैक्ट-चेक मानक भी देखें:"
              : "Read our editorial standards and fact-check policy:"}
          </p>
          <Link
            href="/about"
            className="px-4 py-2 rounded-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold hover:opacity-90 transition"
          >
            {isHi ? "संपादकीय नीति →" : "Editorial Policy →"}
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
