// The "auth" namespace's English texts: sign-in, sign-up, unconfigured notice, session gate, and user menu.
// Part of the auth feature (i18n/). Provider-agnostic; hi.ts translates every key.

/** The auth feature's texts, in English. `{name}` marks an ICU interpolation placeholder. */
const en = {
  signIn: {
    title: "Sign in to {app}",
    description: "Continue with your email and password or Google account.",
    privacyNote: "Email & password or Google sign-in · Strict per-account data isolation",
    linksLabel: "Public site and legal links",
    home: "Home",
    howItWorks: "How It Works",
    features: "Features",
    faq: "FAQ",
    privacy: "Privacy",
    terms: "Terms",
    contact: "Contact",
  },
  signUp: {
    title: "Create your {app} account",
    description: "Sign up with your email and password or Google account.",
  },
  unconfigured: {
    title: "Sign-in isn't configured yet",
    description: "{app} needs your authentication provider keys before people can sign in.",
    hint: "Add your publishable and secret keys to .env and web/.env, then restart the servers.",
  },
  session: {
    checking: "Checking your sign-in…",
    checkFailed: "Couldn't check whether you're signed in",
    accessDeniedTitle: "Couldn't open your workspace",
    accessDeniedBody:
      "Your sign-in session wasn't accepted by {app}. Try again, or sign out and sign in with an allowed account.",
    retry: "Try again",
  },
  userMenu: {
    label: "Account menu for {name}",
    you: "Your account",
    signedInAs: "Signed in as",
    settings: "Settings",
    signOut: "Sign out",
  },
}

export default en
