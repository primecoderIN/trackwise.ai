// The "auth" namespace in Hindi: a translation of en.ts, loaded only when Hindi is chosen. Part of the auth feature
// (i18n/). Machine-quality: to be reviewed by a native speaker.

import type { Translation } from "@/shared/i18n"

import type en from "./en"

/** The auth feature's texts, in Hindi. Same keys as en.ts; `{name}` placeholders stay as they are. */
const hi: Translation<typeof en> = {
  signIn: {
    title: "{app} में साइन इन करें",
    description: "अपने ईमेल और पासवर्ड या Google खाते से जारी रखें।",
    privacyNote: "ईमेल और पासवर्ड या Google साइन इन · प्रत्येक खाते का डेटा पूरी तरह निजी",
    linksLabel: "सार्वजनिक साइट और कानूनी लिंक",
    home: "मुखपृष्ठ",
    howItWorks: "यह कैसे काम करता है",
    features: "विशेषताएँ",
    faq: "सामान्य प्रश्न",
    privacy: "गोपनीयता",
    terms: "शर्तें",
    contact: "संपर्क",
  },
  signUp: {
    title: "अपना {app} खाता बनाएँ",
    description: "अपने ईमेल और पासवर्ड या Google खाते से साइन अप करें।",
  },
  unconfigured: {
    title: "साइन इन अभी कॉन्फ़िगर नहीं है",
    description: "साइन इन शुरू करने से पहले {app} को आपकी प्रमाणीकरण कुंजियाँ चाहिए।",
    hint: ".env और web/.env में अपनी कुंजियाँ जोड़ें और सर्वर दोबारा शुरू करें।",
  },
  session: {
    checking: "आपका साइन इन जाँचा जा रहा है…",
    checkFailed: "यह जाँचा नहीं जा सका कि आप साइन इन हैं या नहीं",
    accessDeniedTitle: "आपका कार्यक्षेत्र नहीं खुल सका",
    accessDeniedBody:
      "{app} ने आपका साइन-इन सत्र स्वीकार नहीं किया। फिर से कोशिश करें, या साइन आउट करके किसी अनुमत खाते से साइन इन करें।",
    retry: "फिर से कोशिश करें",
  },
  userMenu: {
    label: "{name} के लिए खाता मेन्यू",
    you: "आपका खाता",
    signedInAs: "इस रूप में साइन इन",
    settings: "सेटिंग्स",
    signOut: "साइन आउट करें",
  },
}

export default hi
