import { test } from "node:test";
import assert from "node:assert/strict";
import { extractPublicIds } from "../src/lib/media-ids";
import { classifySource, deviceFromUA, normalizePath } from "../src/lib/analytics/classify";

test("extracts Cloudinary public IDs, ignoring transformations, extensions and other hosts", () => {
  const html = `<img src="https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1200/v1734567890/toripulse/articles/abc123.webp"><img src="https://res.cloudinary.com/demo/image/upload/v1/toripulse/articles/def456.jpg"><img src="https://example.com/a/v1/nope.png">`;
  assert.deepEqual(extractPublicIds(html).sort(), ["toripulse/articles/abc123", "toripulse/articles/def456"]);
});
test("traffic source classification", () => {
  const own = "toripulse.com";
  assert.equal(classifySource({ referrerHost: null, ownHost: own }).source, "direct");
  assert.equal(classifySource({ referrerHost: "www.google.com", ownHost: own }).source, "search");
  assert.equal(classifySource({ referrerHost: "l.facebook.com", ownHost: own }).source, "social");
  assert.equal(classifySource({ referrerHost: "t.co", ownHost: own }).source, "social");
  assert.equal(classifySource({ referrerHost: "someblog.ng", ownHost: own }).source, "referral");
  assert.equal(classifySource({ referrerHost: "www.toripulse.com", ownHost: own }).source, "direct");
  assert.equal(classifySource({ ownHost: own, utmSource: "newsletter" }).source, "email");
  assert.equal(classifySource({ ownHost: own, utmSource: "x", utmMedium: "social" }).source, "social");
  assert.equal(classifySource({ ownHost: own, internal: true }).source, "internal");
});
test("device detection", () => {
  assert.equal(deviceFromUA("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), "mobile");
  assert.equal(deviceFromUA("Mozilla/5.0 (Linux; Android 13; Pixel 7) Mobile Safari/537.36"), "mobile");
  assert.equal(deviceFromUA("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "tablet");
  assert.equal(deviceFromUA("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120"), "desktop");
});
test("path normalisation", () => {
  assert.equal(normalizePath("/news/a-story?utm=x#top"), "/news/a-story");
  assert.equal(normalizePath("/"), "/");
  assert.equal(normalizePath("/category/politics/"), "/category/politics");
  for (const bad of ["/admin/x", "/api/pv", "/account", "//evil.com", "news", "/a\u0000b"]) assert.equal(normalizePath(bad), null, bad);
});
