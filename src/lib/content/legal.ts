import type { Company } from "@/lib/settings";

export type Section = { heading: string; body: string[] };
export type PageDef = { title: string; description: string; sections: (c: Company) => Section[] };

export const LEGAL_UPDATED = "1 January 2027";
const contact = (c: Company) => (c.email ? `email us at ${c.email}` : "use the contact form on our Contact page");

/*
 * Starting-point templates written for a Nigerian digital publisher. They are NOT legal advice:
 * have a Nigerian lawyer review them (especially Privacy, Terms and Cookies) before launch.
 */
export const PAGES: Record<string, PageDef> = {
  about: {
    title: "About ToriPulse",
    description: "ToriPulse is a modern Nigerian digital publication delivering news, stories, entertainment, opinion and insight.",
    sections: (c) => [
      { heading: "Who we are", body: [`ToriPulse — Stories That Move People — is a Nigerian digital media publication covering news, politics, business, technology, entertainment, sports, lifestyle, health, education and opinion, for readers in Nigeria, across Africa and around the world.`, `${c.legalName} publishes ToriPulse. Every story is written, edited and published by our editorial team through a central newsroom process, not by anonymous public contributors.`] },
      { heading: "What we stand for", body: ["Accuracy first: we check facts, name our sources where we can, and correct our mistakes openly.", "Independence: advertisers and partners never influence what we report. Advertising is always labelled and kept separate from editorial content.", "Respect for readers: we write clearly, we protect personal data, and we keep intrusive advertising out of the reading experience."] },
      { heading: "Contact", body: [`For editorial, business or advertising enquiries, ${contact(c)}.`] },
    ],
  },
  "editorial-policy": {
    title: "Editorial Policy",
    description: "The standards ToriPulse applies to reporting, sourcing, opinion, sponsored content and corrections.",
    sections: () => [
      { heading: "Accuracy and sourcing", body: ["We aim to verify claims with reliable primary sources before publication. Where information cannot be independently confirmed, we say so. Anonymous sources are used only when there is a clear public interest and the editor knows the source's identity."] },
      { heading: "Fairness and right of reply", body: ["People and organisations criticised in our reporting are given a reasonable opportunity to respond before publication wherever possible."] },
      { heading: "News and opinion", body: ["Opinion pieces are clearly labelled and represent the views of their authors, not necessarily ToriPulse. News reporting is kept separate from commentary."] },
      { heading: "Advertising and sponsored content", body: ["Advertising is clearly distinguishable from editorial content. Advertisers have no say over our coverage. Any sponsored content will be labelled as such."] },
      { heading: "Original work and AI", body: ["We do not republish other organisations' work without permission and attribution. Any use of automated tools in producing content is overseen and checked by a human editor, who remains responsible for what is published."] },
      { heading: "Corrections", body: ["Errors are corrected promptly and transparently. See our Corrections Policy."] },
    ],
  },
  "corrections-policy": {
    title: "Corrections Policy",
    description: "How ToriPulse handles errors and how to report one.",
    sections: (c) => [
      { heading: "Our commitment", body: ["When we get something wrong, we fix it quickly and say so. Significant corrections are noted on the article with the date of the change; trivial typographical fixes may be made without a note."] },
      { heading: "Report an error", body: [`If you believe we have published an error, ${contact(c)}. Please include the article link and what you believe is wrong, with supporting evidence if you have it.`] },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description: "How ToriPulse collects, uses and protects your personal data.",
    sections: (c) => [
      { heading: "Who is responsible", body: [`${c.legalName} ("ToriPulse", "we") is the data controller for personal data collected through this website. ${c.email ? `Contact: ${c.email}.` : "Contact us through our Contact page."}`] },
      { heading: "What we collect", body: ["Account details you give us (name, email, hashed password); comments and likes; newsletter email addresses and your consent records; messages you send through our forms; advertiser booking and payment details (card details are handled by Paystack and never stored by us); and technical and usage data such as pages viewed, device type and approximate location, collected through cookies and similar technologies subject to your consent where required."] },
      { heading: "Why we use it", body: ["We also keep simple, cookieless visit statistics (which page, referring site, device type, and a one-way visitor code that changes every day and cannot identify you or link your visits across days). We do not store your IP address or browser details for this. To run your account, publish and moderate comments, send newsletters and notifications you have asked for, process advertising bookings, keep the site secure and prevent spam, understand how the site is used, and show advertising. Where the law requires consent (for example, newsletters, analytics and personalised advertising cookies) we rely on it; otherwise we rely on our legitimate interests, a contract with you, or a legal obligation."] },
      { heading: "Sharing", body: ["We share data only with service providers who help us operate the site — hosting, image storage, email delivery, payment processing (Paystack), analytics and advertising partners (such as Google) — and where the law requires. We do not sell your personal data. Anonymous commenters' email addresses are never shown publicly."] },
      { heading: "Retention and security", body: ["We keep data only as long as needed for the purposes above or as the law requires. Passwords are stored hashed and we use industry-standard safeguards, but no system is completely secure."] },
      { heading: "Your rights", body: [`Under the Nigeria Data Protection Act 2023 you may ask to access, correct, delete or restrict the use of your data, object to processing, withdraw consent, or complain to the Nigeria Data Protection Commission. To exercise these rights, ${contact(c)}. You can unsubscribe from newsletters at any time using the link in every email.`] },
      { heading: "Changes", body: [`We may update this policy and will change the date below. Last updated: ${LEGAL_UPDATED}.`] },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    description: "The terms that apply when you use ToriPulse.",
    sections: (c) => [
      { heading: "Using the site", body: ["By using ToriPulse you agree to these terms. You must not misuse the site, attempt to breach its security, scrape it in ways that harm its operation, or post unlawful, defamatory, abusive or misleading material."] },
      { heading: "Our content", body: [`Articles, images and design on this site belong to ${c.legalName} or its licensors and are protected by copyright. You may share links and short quotations with attribution; you may not republish our content in full without written permission.`] },
      { heading: "Comments and accounts", body: ["You are responsible for what you post and for keeping your login secure. We may moderate, remove comments and suspend accounts that break these terms. Comments express their authors' views, not ours."] },
      { heading: "Advertising and payments", body: ["Advertising bookings are subject to payment confirmation and editorial and legal approval. We may reject advertisements that are misleading, unlawful or unsuitable; rejected bookings are handled as described on the booking page."] },
      { heading: "Liability", body: ["We work hard to be accurate but provide the site \"as is\". To the extent permitted by Nigerian law, we are not liable for losses arising from your use of the site or from third-party sites we link to."] },
      { heading: "Governing law", body: [`These terms are governed by the laws of the Federal Republic of Nigeria. Last updated: ${LEGAL_UPDATED}. Questions: ${contact(c)}.`] },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    description: "The cookies and similar technologies ToriPulse uses and how to control them.",
    sections: () => [
      { heading: "What cookies are", body: ["Cookies are small files stored on your device. We also use similar technologies such as local storage."] },
      { heading: "Cookies we use", body: ["Strictly necessary: keep you signed in and protect the site from abuse (for example the session cookie). These do not need consent.", "Preferences: remember choices such as dismissed prompts.", "Analytics and advertising: where we enable them (such as Google Analytics or Google AdSense), they will only run after you consent, where consent is required."] },
      { heading: "Your choices", body: ["You can block or delete cookies in your browser settings; some features, such as staying signed in, may stop working."] },
    ],
  },
};
