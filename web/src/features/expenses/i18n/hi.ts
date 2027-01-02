// The "expenses" namespace in Hindi: a translation of en.ts, loaded only when Hindi is chosen. Part of the expenses
// feature (i18n/). Machine-quality: to be reviewed by a native speaker.

import type { Translation } from "@/shared/i18n"

import type en from "./en"

/** The expenses feature's texts, in Hindi. Same keys as en.ts; ICU placeholders and plural forms match en.ts. */
const hi: Translation<typeof en> = {
  page: {
    title: "खर्च",
    description: "अपने खर्च जोड़ें, खोजें, बदलें और हटाएँ।",
    loadFailed: "आपके खर्च लोड नहीं हो सके",
  },
  fields: {
    id: "आईडी",
    date: "तारीख",
    merchant: "व्यापारी",
    category: "श्रेणी",
    amount: "राशि",
    currency: "मुद्रा",
    paidWith: "भुगतान का तरीका",
    note: "नोट",
    noteOptional: "नोट (वैकल्पिक)",
  },
  actions: {
    cancel: "रद्द करें",
    save: "सहेजें",
    saving: "सहेजा जा रहा है…",
    delete: "हटाएँ",
  },
  add: {
    open: "खर्च जोड़ें",
    title: "खर्च जोड़ें",
    description: "राशि {currency} में लिखें, जैसे {example}।",
    merchantExample: "Corner Bistro",
    noteExample: "रात का खाना",
    added: "खर्च जोड़ दिया गया",
  },
  filters: {
    search: "खोजें",
    searchPlaceholder: "व्यापारी या नोट",
    clearSearch: "खोज साफ़ करें",
    allCategories: "सभी श्रेणियाँ",
    from: "कब से",
    to: "कब तक",
    presetsLabel: "त्वरित तिथि सीमाएँ",
    presetThisMonth: "इस महीने",
    presetLastMonth: "पिछला महीना",
    presetLast30Days: "पिछले 30 दिन",
    clear: "फ़िल्टर साफ़ करें",
    openSheet: "फ़िल्टर",
    openSheetActive: "फ़िल्टर ({count})",
    sheetTitle: "खर्च फ़िल्टर करें",
    done: "नतीजे दिखाएँ",
  },
  toolbar: {
    count: "{count, plural, one {# खर्च} other {# खर्च}}",
    showingNewest: "सबसे नए {shown} दिखाए जा रहे हैं",
    showingRange: "{from}–{to} दिखाए जा रहे हैं",
    pageTotal: "पेज कुल {amount}",
    pageOf: "पेज {page} / {pages}",
    selected: "{count, plural, one {# चुना गया} other {# चुने गए}}",
    deleteSelected: "चुने गए हटाएँ",
    previousPage: "पिछला पेज",
    nextPage: "अगला पेज",
  },
  table: {
    loading: "लोड हो रहा है…",
    noMatches: "इन फ़िल्टर से मेल खाता कोई खर्च नहीं है।",
    emptyTitle: "अभी कोई खर्च दर्ज नहीं है",
    emptyDescription: "अपना पहला खर्च यहाँ जोड़ें या चैट पैनल में सहायक से कहें।",
    sortBy: "{column} के अनुसार क्रम से लगाएँ",
    selectAll: "सभी चुनें",
    selectRow: "#{id} चुनें",
    actions: "कार्रवाइयाँ",
    editRow: "#{id} बदलें",
    deleteRow: "#{id} हटाएँ",
  },
  edit: {
    title: "खर्च #{id} बदलें",
    description: "इस खर्च का विवरण बदलें। केवल बदले गए फ़ील्ड सहेजे जाते हैं।",
    date: "#{id} की तारीख",
    merchant: "#{id} का व्यापारी",
    category: "#{id} की श्रेणी",
    amount: "#{id} की राशि",
    currency: "#{id} की मुद्रा",
    paymentMethod: "#{id} के भुगतान का तरीका",
    note: "#{id} का नोट",
    save: "#{id} के बदलाव सहेजें",
    cancel: "#{id} को बदलना रद्द करें",
    updated: "खर्च बदल दिया गया",
  },
  delete: {
    titleOne: "यह खर्च हटाएँ?",
    titleSeveral: "{count, plural, one {# खर्च हटाएँ?} other {# खर्च हटाएँ?}}",
    describeOne: "{merchant}, {date} को {amount}। यह कार्रवाई वापस नहीं ली जा सकती।",
    describeSeveral: "यह कार्रवाई वापस नहीं ली जा सकती।",
    deleted: "{count, plural, one {खर्च हटा दिया गया} other {# खर्च हटा दिए गए}}",
    failed: "{count, plural, one {# खर्च हटाया नहीं जा सका: {reason}} other {# खर्च हटाए नहीं जा सके: {reason}}}",
  },
}

export default hi
