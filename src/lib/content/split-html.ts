/** Splits article HTML after the nth paragraph so an ad can sit inside the story. Returns null if the story is too short. */
export function splitAfterParagraph(html: string, n = 3): [string, string] | null {
  let idx = -1;
  for (let i = 0; i < n; i++) { idx = html.indexOf("</p>", idx + 1); if (idx === -1) return null; }
  const cut = idx + 4;
  const rest = html.slice(cut);
  return (rest.match(/<\/p>/g)?.length ?? 0) >= 2 ? [html.slice(0, cut), rest] : null;
}
