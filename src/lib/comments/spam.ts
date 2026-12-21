// Pure functions: no database, trivially testable.

/** Normalises newlines, strips control characters, collapses blank-line runs. Output is plain text: it is only ever rendered escaped. */
export function cleanCommentBody(raw: string): string {
  return raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

export const countLinks = (s: string) => (s.match(/(https?:\/\/|www\.)\S+/gi) ?? []).length;

const SPAM_WORDS = /\b(viagra|cialis|casino|porn|xxx|crypto\s+giveaway|forex\s+signals?|loan\s+offer|whatsapp\s*\+?\d{6,}|earn\s+\$?\d+\s*(daily|per\s+day)|click\s+here\s+to\s+win)\b/i;

export type Verdict = { ok: true; needsReview: boolean } | { ok: false; reason: string };

export function spamVerdict(body: string, registered: boolean): Verdict {
  if (body.length < 2) return { ok: false, reason: "Your comment is too short." };
  if (body.length > 2000) return { ok: false, reason: "Comments can be up to 2,000 characters." };
  if (/(.)\1{11,}/.test(body)) return { ok: false, reason: "Your comment looks like spam. Please rephrase it." };
  if (SPAM_WORDS.test(body)) return { ok: false, reason: "Your comment looks like spam and couldn't be posted." };
  const links = countLinks(body);
  if (links > 2 || (!registered && links > 0)) return { ok: false, reason: registered ? "Please include at most two links." : "Anonymous comments can't include links. Sign in to share a link." };
  const letters = body.replace(/[^A-Za-z]/g, "");
  const shouting = letters.length > 20 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.7;
  return { ok: true, needsReview: links > 0 || shouting };
}
