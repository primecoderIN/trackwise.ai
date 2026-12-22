// The "app" namespace in Hindi: a translation of en.ts, loaded only when Hindi is chosen. Part of the app
// composition (app/_i18n/). Machine-quality: to be reviewed by a native speaker.

import type { Translation } from "@/shared/i18n"

import type en from "./en"

/** The app frame's texts, in Hindi. Same keys as en.ts; `{name}` placeholders stay as they are. */
const hi: Translation<typeof en> = {
  menu: "मेन्यू",
  groups: {
    overview: "अवलोकन",
    money: "धन और खर्च",
    insights: "विश्लेषण",
    account: "सेटिंग्स",
  },
  pages: {
    dashboard: "डैशबोर्ड",
    expenses: "खर्च",
    budgets: "बजट",
    splits: "बँटवारा",
    categories: "श्रेणियाँ",
    reports: "रिपोर्ट",
    settings: "सेटिंग्स",
    signIn: "साइन इन",
    signUp: "साइन अप",
  },
  palette: {
    open: "खोजें या पेज पर जाएँ…",
    shortcut: "Ctrl+K",
    macShortcut: "⌘K",
    title: "कमांड पैलेट",
    description: "किसी भी पेज पर जाएँ या कोई कार्रवाई चलाएँ।",
    placeholder: "पेज या कार्रवाई लिखें…",
    empty: "कोई मेल खाता पेज या कार्रवाई नहीं मिली।",
    pagesGroup: "पेज",
    actionsGroup: "त्वरित कार्रवाइयाँ",
    newExpense: "नया खर्च जोड़ें",
    openAssistant: "सहायक खोलें या बंद करें",
    toggleTheme: "लाइट / डार्क थीम बदलें",
    switchLanguage: "भाषा {language} में बदलें",
    hintNavigate: "चुनें",
    hintOpen: "खोलें",
    hintClose: "बंद करें",
  },
  topBar: {
    addExpense: "खर्च जोड़ें",
    assistantShortcut: "सहायक खोलें या बंद करें ({shortcut})",
  },
  welcome: {
    title: "{app} में आपका स्वागत है",
    description: "एक मिनट में अपनी प्राथमिकताएँ सेट करें, या छोड़ें और तुरंत शुरू करें।",
    stepOf: "चरण {step} / {total}",
    stepLanguage: "अपनी भाषा चुनें",
    stepRegion: "डिफ़ॉल्ट मुद्रा और टाइमज़ोन",
    currencyLabel: "डिफ़ॉल्ट मुद्रा",
    currencyHint: "नया खर्च जोड़ते समय पहले से चुनी होती है। कुल योग और बजट {baseCurrency} में होते हैं।",
    timezoneLabel: "टाइमज़ोन",
    timezoneHint: "आपके ब्राउज़र से स्वतः चुना गया; आज की तारीख़ और मासिक अवधि के लिए उपयोग होता है।",
    stepBudget: "वैकल्पिक मासिक बजट ({currency} में)",
    budgetPlaceholder: "जैसे 2000",
    budgetHint: "अगर आप बाद में बजट तय करना चाहते हैं तो इसे खाली छोड़ दें।",
    stepAssistant: "सहायक आज़माएँ",
    assistantHint: "सेटअप के बाद सहायक में आज़माने के लिए एक वाक्य चुनें, या खाली छोड़ें:",
    prompt1: "आज Corner Bistro पर दोपहर के खाने में कार्ड से {amount} खर्च किए",
    prompt2: "इस महीने मैंने कुल कितना खर्च किया?",
    termsLabel: "मैं सेवा की शर्तों और गोपनीयता नीति ({version}) से सहमत हूँ।",
    viewTerms: "शर्तें",
    viewPrivacy: "गोपनीयता",
    back: "पीछे",
    next: "आगे बढ़ें",
    skip: "अतिरिक्त छोड़ें",
    finish: "सेटअप पूरा करें",
    saving: "सहेजा जा रहा है…",
  },
  notFound: {
    title: "पेज नहीं मिला",
    description: "इस पते पर कोई पेज नहीं है।",
    backHome: "डैशबोर्ड पर जाएँ",
    backLanding: "मुखपृष्ठ",
  },
  assistant: {
    open: "सहायक",
    title: "सहायक",
    description: "{app} सहायक से बात करें।",
  },
  install: {
    button: "ऐप इंस्टॉल करें",
    ariaLabel: "इस डिवाइस पर {app} इंस्टॉल करें",
    title: "{app} इंस्टॉल करें",
    description: "फ़ुल-स्क्रीन और एक-टैप एक्सेस के लिए {app} को अपनी होम स्क्रीन पर सेव करें।",
    iosStep1: "अपने ब्राउज़र टूलबार में शेयर (Share) बटन पर टैप करें।",
    iosStep2: 'नीचे स्क्रॉल करें और "Add to Home Screen" पर टैप करें।',
    iosStep3: 'पुष्टि करने के लिए ऊपर कोने में "Add" पर टैप करें।',
    done: "ठीक है",
  },
  errors: {
    app: "{app} में कोई समस्या आ गई",
    page: "इस पेज में कोई समस्या आ गई",
    assistant: "सहायक में कोई समस्या आ गई",
    backHome: "डैशबोर्ड पर जाएँ",
  },
}

export default hi
