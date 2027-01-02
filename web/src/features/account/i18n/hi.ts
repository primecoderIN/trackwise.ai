// The "account" namespace in Hindi: a translation of en.ts, loaded only when Hindi is chosen. Part of the account
// feature (i18n/). Machine-quality: to be reviewed by a native speaker.

import type { Translation } from "@/shared/i18n"

import type en from "./en"

/** The account feature's texts, in Hindi. Same keys as en.ts; ICU placeholders and plural forms match en.ts. */
const hi: Translation<typeof en> = {
  page: {
    title: "सेटिंग्स",
    description: "आपकी प्रोफ़ाइल, प्रदर्शन प्राथमिकताएँ, खाता सुरक्षा और डेवलपर पहुँच।",
  },
  sections: {
    label: "सेटिंग्स के भाग",
    profile: "प्रोफ़ाइल",
    preferences: "प्राथमिकताएँ",
    security: "सुरक्षा",
    developer: "डेवलपर",
  },
  profile: {
    title: "प्रोफ़ाइल",
    description: "आपका नाम, ईमेल और तस्वीर उस खाते से आते हैं जिससे आप साइन इन करते हैं।",
    you: "आपका खाता",
    noEmail: "कोई ईमेल पता नहीं",
    termsAccepted: "शर्तें और गोपनीयता ({version}) {date} को स्वीकार की गईं",
  },
  preferences: {
    title: "प्राथमिकताएँ",
    description: "अपनी भाषा, डिफ़ॉल्ट मुद्रा, टाइमज़ोन और थीम चुनें।",
    languageTitle: "भाषा",
    languageDescription: "मेन्यू, पेज, त्रुटि संदेश और सहायक के जवाब इसी भाषा में दिखेंगे।",
    currencyTitle: "डिफ़ॉल्ट मुद्रा",
    currencyDescription:
      "नया खर्च जोड़ते समय या सहायक से बात करते समय पहले से चुनी होती है। कुल योग और बजट आपकी लॉक की गई डिस्प्ले मुद्रा ({displayCurrency}) में ट्रैक होते हैं।",
    displayCurrencyTitle: "डिस्प्ले मुद्रा",
    displayCurrencyDescription: "सभी कुल योग, डैशबोर्ड, बजट और रिपोर्ट के लिए उपयोग होती है। सेटअप के दौरान स्थायी रूप से लॉक।",
    displayCurrencyLocked: "लॉक",
    timezoneTitle: "टाइमज़ोन",
    timezoneDescription: "आज की तारीख़, मासिक सारांश, बजट और रिपोर्ट के लिए उपयोग किया जाता है।",
    useBrowserTimezone: "ब्राउज़र टाइमज़ोन उपयोग करें ({zone})",
    themeTitle: "थीम",
    themeDescription: "लाइट और डार्क मोड के बीच बदलें, या अपने डिवाइस का अनुसरण करें (इस ब्राउज़र पर सहेजा जाता है)।",
    themeColorTitle: "थीम रंग",
    themeColorDescription: "बटन, हाइलाइट, चार्ट और ब्राउज़र टैब आइकन के लिए मुख्य रंग चुनें (इस ब्राउज़र पर सहेजा जाता है)।",
    saved: "प्राथमिकताएँ सहेजी गईं।",
  },
  security: {
    title: "खाता सुरक्षा",
    description: "अपना ईमेल सत्यापन, पासवर्ड और जुड़ा हुआ Google खाता एक ही जगह प्रबंधित करें।",
    accountTitle: "साइन-इन तरीके और पासवर्ड",
    accountHint: "अपना ईमेल सत्यापित करें, पासवर्ड बदलें या अपना Google खाता जोड़ें।",
    manage: "सुरक्षा प्रबंधित करें",
  },
  tokens: {
    title: "एक्सेस टोकन",
    description:
      "टोकन से कोई दूसरा ऐप (कोई MCP क्लाइंट, जैसे डेस्कटॉप असिस्टेंट) आपकी ओर से आपके खर्च पढ़ और बदल सकता है। " +
      "इसे पासवर्ड की तरह सँभालकर रखें।",
    loadFailed: "आपके एक्सेस टोकन लोड नहीं हो सके",
    none: "अभी कोई एक्सेस टोकन नहीं है।",
    create: "नया टोकन",
    endsWith: "अंत में {hint}",
    dates: "बनाया गया {created} · समाप्ति {expires}",
    lastUsed: "पिछला उपयोग {when}",
    neverUsed: "कभी उपयोग नहीं हुआ",
    expired: "समाप्त",
    revoke: "रद्द करें",
    revokeLabel: "टोकन {name} रद्द करें",
    revokeTitle: "यह टोकन रद्द करें?",
    revokeDescription: "“{name}” का उपयोग करने वाले ऐप्स तुरंत काम करना बंद कर देंगे। इसे वापस नहीं किया जा सकता।",
    revoked: "टोकन रद्द कर दिया गया है।",
    mcpConfigTitle: "MCP क्लाइंट जोड़ें",
    mcpConfigHint: "<YOUR_ACCESS_TOKEN> को ऊपर बनाए गए अपने टोकन से बदलें।",
  },
  newToken: {
    title: "नया एक्सेस टोकन",
    description: "इसे उस ऐप का नाम दें जो इसका उपयोग करेगा, ताकि आप अपने टोकन पहचान सकें।",
    name: "नाम",
    nameExample: "जैसे डेस्कटॉप असिस्टेंट",
    lifetime: "इतने समय बाद समाप्त",
    days: "{count, plural, one {# दिन} other {# दिन}}",
    create: "टोकन बनाएँ",
    creating: "बनाया जा रहा है…",
    createdTitle: "अपना टोकन अभी कॉपी करें",
    createdDescription: "यह सिर्फ़ इसी बार दिखाया जाएगा। इसे सुरक्षित जगह रखें: जिसके पास यह है, वह आपके खर्च पढ़ और बदल सकता है।",
    token: "आपका नया टोकन",
    copy: "कॉपी करें",
    copied: "क्लिपबोर्ड पर कॉपी हो गया।",
    copyFailed: "कॉपी नहीं हो सका। टोकन चुनकर ख़ुद कॉपी करें।",
    done: "हो गया",
  },
  actions: {
    cancel: "रद्द करें",
  },
}

export default hi
