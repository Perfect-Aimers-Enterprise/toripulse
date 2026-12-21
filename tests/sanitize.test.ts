import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeArticleHtml as s } from "../src/lib/content/sanitize";

const CLD = "https://res.cloudinary.com/demo/image/upload/v1/toripulse/articles/a.webp";

test("removes scripts and event handlers", () => {
  assert.doesNotMatch(s("<p>hi</p><script>alert(1)</script>"), /script|alert/i);
  assert.doesNotMatch(s(`<img src="${CLD}" onerror="alert(1)">`), /onerror/i);
  assert.doesNotMatch(s('<a href="https://example.com" onclick="x()">x</a>'), /onclick/i);
  assert.doesNotMatch(s("<svg onload=alert(1)><circle/></svg>"), /svg|onload/i);
  assert.doesNotMatch(s("<object data=x></object><embed src=x><form action=x><input></form>"), /object|embed|form|input/i);
});
test("blocks javascript: and data: URLs", () => {
  assert.doesNotMatch(s('<a href="javascript:alert(1)">x</a>'), /javascript:/i);
  assert.doesNotMatch(s('<a href="JaVaScRiPt:alert(1)">x</a>'), /javascript:/i);
  assert.doesNotMatch(s('<img src="data:text/html;base64,PHNjcmlwdD4=">'), /data:/i);
});
test("strips style and class attributes", () => {
  const out = s('<p style="position:fixed" class="x" id="y">t</p>');
  assert.doesNotMatch(out, /style|class|id=/);
});
test("links get noopener and open in a new tab", () => {
  const out = s('<a href="https://example.com/a">x</a>');
  assert.match(out, /rel="noopener noreferrer"/); assert.match(out, /target="_blank"/);
});
test("only Cloudinary images survive", () => {
  assert.match(s(`<img src="${CLD}" alt="ok">`), /res\.cloudinary\.com/);
  assert.doesNotMatch(s('<img src="https://evil.example/x.png">'), /<img/);
  assert.doesNotMatch(s('<img src="https://res.cloudinary.com.evil.example/image/upload/v1/x.png">'), /<img/);
  assert.doesNotMatch(s('<img src="http://res.cloudinary.com/demo/image/upload/v1/x.png">'), /<img/);
});
test("only YouTube embeds survive", () => {
  assert.match(s('<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>'), /youtube-nocookie\.com\/embed\/abc/);
  assert.doesNotMatch(s('<iframe src="https://evil.example/embed/abc"></iframe>'), /iframe/);
  assert.doesNotMatch(s('<iframe src="https://www.youtube.com.evil.example/embed/abc"></iframe>'), /iframe/);
  assert.doesNotMatch(s('<iframe src="https://www.youtube.com/watch?v=abc"></iframe>'), /iframe/);
  assert.doesNotMatch(s('<iframe srcdoc="<script>alert(1)</script>"></iframe>'), /iframe|srcdoc|script/);
});
test("keeps normal editorial markup", () => {
  const html = `<h2>Title</h2><p><strong>b</strong> <em>i</em></p><ul><li>x</li></ul><blockquote>q</blockquote><hr><table><tbody><tr><td>c</td></tr></tbody></table><figure data-figure><img src="${CLD}" alt="a"><figcaption>cap</figcaption></figure>`;
  const out = s(html);
  for (const t of ["<h2>", "<strong>", "<em>", "<ul>", "<blockquote>", "<hr", "<table>", "<figcaption>cap"]) assert.ok(out.includes(t), `missing ${t}`);
});
