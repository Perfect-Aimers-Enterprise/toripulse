import { Node } from "@tiptap/core";

/** Image with a visible caption, serialised as <figure><img><figcaption>. */
export const FigureImage = Node.create({
  name: "figureImage",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null }, alt: { default: "" }, caption: { default: "" } };
  },
  parseHTML() {
    return [{
      tag: "figure[data-figure]",
      getAttrs: (el) => {
        const e = el as HTMLElement;
        return {
          src: e.querySelector("img")?.getAttribute("src"),
          alt: e.querySelector("img")?.getAttribute("alt") ?? "",
          caption: e.querySelector("figcaption")?.textContent ?? "",
        };
      },
    }];
  },
  renderHTML({ node }) {
    const { src, alt, caption } = node.attrs as { src: string; alt: string; caption: string };
    const img = ["img", { src, alt, loading: "lazy" }] as const;
    return caption
      ? ["figure", { "data-figure": "" }, img, ["figcaption", {}, caption]]
      : ["figure", { "data-figure": "" }, img];
  },
});
