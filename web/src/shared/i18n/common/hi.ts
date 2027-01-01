// The "common" namespace in Hindi: a translation of en.ts, loaded only when Hindi is chosen. Part of shared/i18n.
// Machine-quality: to be reviewed by a native speaker.

import type { Translation } from "../namespace"
import type en from "./en"

/** The shared texts, in Hindi. Same keys as en.ts; `{name}` placeholders stay as they are. */
const hi: Translation<typeof en> = {
  errors: {
    unexpected: "कुछ गड़बड़ हो गई। फिर से कोशिश करें; अगर बार-बार हो, तो पेज दोबारा लोड करें।",
    unreachable: "अभी {app} से संपर्क नहीं हो पा रहा है। अपना कनेक्शन जाँचें और फिर से कोशिश करें।",
    unreadable: "API ने ऐसा जवाब भेजा जिसे यह ऐप पढ़ नहीं सका।",
    requestFailed: "अनुरोध विफल रहा ({status})",
    emptyAnswer: "API ने खाली जवाब भेजा ({status})",
  },
  retry: {
    tryAgain: "फिर से कोशिश करें",
    tryingAgain: "फिर से कोशिश की जा रही है…",
    retry: "दोबारा कोशिश करें",
  },
  refreshNotice: {
    stale: "रीफ़्रेश नहीं हो सका, इसलिए यह जानकारी पुरानी हो सकती है: {message}",
  },
  placeholder: {
    comingSoon: "जल्द आ रहा है",
  },
  theme: {
    change: "थीम बदलें",
    mode: "रूप-रंग",
    color: "थीम रंग",
    light: "लाइट",
    dark: "डार्क",
    system: "सिस्टम",
    colors: {
      teal: "टील",
      blue: "नीला",
      indigo: "इंडिगो",
      emerald: "पन्ना",
      rose: "गुलाबी",
      amber: "एंबर",
    },
  },
  ui: {
    close: "बंद करें",
    toggleSidebar: "साइडबार दिखाएँ या छिपाएँ",
    sidebarTitle: "साइडबार",
    sidebarDescription: "मोबाइल साइडबार दिखाता है।",
    resizePanels: "पैनल का आकार बदलें",
    loading: "लोड हो रहा है",
    backToTop: "शीर्ष पर जाएँ",
    copy: "कॉपी करें",
    copied: "कॉपी हो गया",
    toggleWrap: "वर्ड रैप बदलें",
  },
  privacy: {
    revealAmount: "छिपी राशि दिखाएँ या छिपाएँ",
  },
  network: {
    offline: "आप ऑफ़लाइन हैं। कनेक्शन वापस आने तक बदलाव सहेजे नहीं जा सकते।",
  },
  toast: {
    titles: {
      success: "पूर्ण",
      error: "त्रुटि",
      warning: "चेतावनी",
      info: "सूचना",
    },
    dismiss: "सूचना बंद करें",
    region: "सूचनाएँ",
  },
  money: {
    inBase: "≈ {amount}",
    inBaseLabel: "{currency} में {amount}, {date} की दर {rate} पर",
  },
  language: {
    change: "भाषा बदलें",
    loadFailed: "{language} में नहीं बदला जा सका। अपना कनेक्शन जाँचकर फिर से कोशिश करें।",
  },
  currency: {
    choose: "मुद्रा चुनें",
  },
  timezone: {
    choose: "टाइमज़ोन चुनें",
    searchPlaceholder: "शहर या क्षेत्र खोजें…",
    searchLabel: "टाइमज़ोन खोजें",
    listLabel: "टाइमज़ोन",
    empty: "कोई मेल खाता टाइमज़ोन नहीं मिला।",
  },
  monthPicker: {
    previous: "पिछला महीना",
    next: "अगला महीना",
    current: "इस महीने",
    choose: "महीना और वर्ष चुनें",
  },
  datePicker: {
    placeholder: "तारीख चुनें",
    day: "दिन",
    month: "महीना",
    year: "वर्ष",
    dayPlaceholder: "दि",
    monthPlaceholder: "मा",
    yearPlaceholder: "वर्ष",
    empty: "खाली",
    openCalendar: "कैलेंडर खोलें",
    today: "आज",
    now: "अभी",
    clear: "साफ़ करें",
    done: "हो गया",
    time: "समय",
    hour: "घंटा",
    minute: "मिनट",
    second: "सेकंड",
    previousMonth: "पिछला महीना",
    nextMonth: "अगला महीना",
    previousYear: "पिछला वर्ष",
    nextYear: "अगला वर्ष",
    chooseMonth: "महीना और वर्ष चुनें",
    backToCalendar: "कैलेंडर पर वापस जाएँ",
    chooseDate: "तारीख चुनें",
    chooseDateTime: "तारीख और समय चुनें",
    chooseTime: "समय चुनें",
  },
}

export default hi
