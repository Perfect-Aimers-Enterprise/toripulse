export const BRAND = {
  name: "ToriPulse",
  tagline: "Stories That Move People",
  description:
    "ToriPulse is a modern Nigerian digital media publication delivering news, stories, entertainment, opinion and insight to Africa and the world.",
  colors: { green: "#138628", greenDark: "#075B2A", brand: "#18A83A", lime: "#75E637", white: "#FFFFFF", charcoal: "#101810" },
  copyright: () => `© ${new Date().getFullYear()} ToriPulse. All rights reserved.`,
} as const;
