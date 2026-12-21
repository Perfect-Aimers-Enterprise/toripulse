import { test } from "node:test";
import assert from "node:assert/strict";
import { bylineName, bylineHref, parseByline } from "../src/lib/content/byline";
import { pageHref, parsePage } from "../src/lib/pagination";

const staff = (over = {}) => ({ displayName: "Ada Okafor", slug: "ada-okafor", isPublicProfile: true, user: { fullName: "Ada O." }, ...over });

test("staff byline: name falls back to account name; link only when the profile is public", () => {
  assert.equal(bylineName({ author: staff() }), "Ada Okafor");
  assert.equal(bylineName({ author: staff({ displayName: null }) }), "Ada O.");
  assert.equal(bylineHref({ author: staff() }), "/author/ada-okafor");
  assert.equal(bylineHref({ author: staff({ isPublicProfile: false }) }), null);
  assert.equal(bylineHref({ author: staff({ slug: null }) }), null);
});
test("editorial identity wins over staff and links only while active", () => {
  const editorial = { name: "ToriPulse Newsroom", slug: "newsroom", isActive: true };
  assert.equal(bylineName({ author: staff(), editorial }), "ToriPulse Newsroom");
  assert.equal(bylineHref({ editorial }), "/author/newsroom");
  assert.equal(bylineHref({ editorial: { ...editorial, isActive: false } }), null);
  assert.equal(bylineName({}), "ToriPulse Staff");
});
test("byline form values are validated", () => {
  assert.deepEqual(parseByline("staff:cm1abc2def"), { kind: "staff", id: "cm1abc2def" });
  assert.deepEqual(parseByline("identity:cm9xyz8wvu"), { kind: "identity", id: "cm9xyz8wvu" });
  for (const bad of ["", null, undefined, "staff:", "admin:cm1abc2def", "staff:../../x", "staff:a b c d e"]) assert.equal(parseByline(bad as string), null, String(bad));
});
test("pagination URLs are real paths; page 1 has one canonical URL", () => {
  assert.equal(pageHref("/category/politics", 1), "/category/politics");
  assert.equal(pageHref("/category/politics", 3), "/category/politics/page/3");
  assert.equal(parsePage("2"), 2);
  for (const bad of ["0", "-1", "abc", "1.5", "", undefined, "99999"]) assert.equal(parsePage(bad), null, String(bad));
});
