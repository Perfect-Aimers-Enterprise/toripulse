import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCommentBody, spamVerdict, countLinks } from "../src/lib/comments/spam";
const v = (s: string, reg = false) => spamVerdict(cleanCommentBody(s), reg);

test("normal comments pass", () => assert.equal(v("Great reporting, thank you.").ok, true));
test("markup is kept as inert text (React escapes it at render)", () => assert.ok(cleanCommentBody("<script>alert(1)</script>").includes("<script>")));
test("control and bidi characters are stripped", () => assert.equal(cleanCommentBody("a\u0000b\u202Ec\u200Bd"), "abcd"));
test("blank-line runs collapse", () => assert.equal(cleanCommentBody("a\n\n\n\n\nb"), "a\n\nb"));
test("anonymous links rejected; registered link goes to review; 3 links rejected", () => {
  assert.equal(v("see http://spam.example/x").ok, false);
  const r = v("source: https://example.com/a", true); assert.ok(r.ok && r.needsReview);
  assert.equal(v("http://a.com http://b.com http://c.com", true).ok, false);
});
test("spam phrases, floods, size limits", () => {
  assert.equal(v("Best casino bonus here").ok, false);
  assert.equal(v("aaaaaaaaaaaaaaaaaaaa").ok, false);
  assert.equal(v("x").ok, false);
  assert.equal(v("a ".repeat(1100)).ok, false);
});
test("shouting from a registered reader is held for review", () => { const r = v("THIS IS COMPLETELY OUTRAGEOUS AND WRONG", true); assert.ok(r.ok && r.needsReview); });
test("link counter", () => assert.equal(countLinks("www.a.com and https://b.com"), 2));
