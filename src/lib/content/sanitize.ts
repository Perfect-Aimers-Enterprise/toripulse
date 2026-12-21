import sanitizeHtml from "sanitize-html";

const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\//;
const YOUTUBE = /^https:\/\/www\.(youtube|youtube-nocookie)\.com\/embed\//;

/**
 * Allow-list sanitiser for article HTML. Editors are trusted staff, but their
 * browsers and pasted content are not: this is the single gate before storage.
 * Only Cloudinary images and YouTube embeds survive; all scripts, styles,
 * event handlers and unknown tags are removed.
 */
export function sanitizeArticleHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ["h2","h3","h4","p","br","strong","em","u","s","a","ul","ol","li","blockquote","hr","figure","figcaption","img","table","thead","tbody","tr","th","td","iframe"],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      figure: ["data-figure"],
      th: ["colspan", "rowspan"], td: ["colspan", "rowspan"],
      iframe: ["src", "width", "height", "allowfullscreen", "title", "loading"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesAppliedToAttributes: ["href", "src"],
    allowProtocolRelative: false,
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com"],
    allowIframeRelativeUrls: false,
    transformTags: {
      a: (_t, attribs) => ({ tagName: "a", attribs: { href: attribs.href ?? "", rel: "noopener noreferrer", target: "_blank" } }),
      img: (_t, attribs) => ({ tagName: "img", attribs: { ...attribs, loading: "lazy", alt: attribs.alt ?? "" } }),
    },
    exclusiveFilter: (f) =>
      (f.tag === "img" && !CLOUDINARY.test(f.attribs.src ?? "")) ||
      (f.tag === "iframe" && !YOUTUBE.test(f.attribs.src ?? "")),
  });
}

export const plainText = (html: string) =>
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
