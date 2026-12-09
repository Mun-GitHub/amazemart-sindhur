import test from "node:test";
import assert from "node:assert/strict";
import {
  slugFromUrl,
  urlCandidatesForSlug,
  getPostDate,
  prepareBlogList,
  formatPostDate,
  formatImageCredit,
  formatImageCaption,
} from "./blog.ts";
import { isAllowedImageUrl } from "./imageHosts.ts";

const post = (over: Record<string, unknown>) =>
  ({ uid: "u", title: "t", url: "/blog/t", locale: "en-us", ...over }) as any;

test("slugFromUrl strips /blog/ prefix or leading slash", () => {
  assert.equal(slugFromUrl("/blog/my-post"), "my-post");
  assert.equal(slugFromUrl("/my-post"), "my-post");
  assert.equal(slugFromUrl("my-post"), "my-post");
  assert.equal(slugFromUrl("/blog/my-post/"), "my-post");
});

test("urlCandidatesForSlug returns both stored forms", () => {
  assert.deepEqual(urlCandidatesForSlug("my-post"), ["/blog/my-post", "/my-post"]);
});

test("getPostDate prefers date, falls back to publish time", () => {
  assert.equal(
    getPostDate(post({ date: "2024-01-02T00:00:00.000Z", publish_details: { time: "2025-01-01T00:00:00.000Z" } })),
    "2024-01-02T00:00:00.000Z"
  );
  assert.equal(
    getPostDate(post({ date: null, publish_details: { time: "2025-01-01T00:00:00.000Z" } })),
    "2025-01-01T00:00:00.000Z"
  );
  assert.equal(getPostDate(post({})), undefined);
});

test("prepareBlogList drops archived and sorts newest first", () => {
  const list = prepareBlogList([
    post({ uid: "old", date: "2024-01-01T00:00:00.000Z" }),
    post({ uid: "archived", date: "2026-01-01T00:00:00.000Z", is_archived: true }),
    post({ uid: "new", date: "2025-06-01T00:00:00.000Z" }),
    post({ uid: "nodate", publish_details: { time: "2025-12-01T00:00:00.000Z" } }),
    post({ uid: "undated" }),
  ]);
  assert.deepEqual(list.map((p) => p.uid), ["nodate", "new", "old", "undated"]);
});

test("formatPostDate formats by locale and tolerates missing input", () => {
  assert.equal(formatPostDate("2024-03-11T09:50:14.470Z", "en-us"), "March 11, 2024");
  assert.equal(formatPostDate(undefined, "en-us"), "");
  assert.equal(formatPostDate("not-a-date", "en-us"), "");
});

test("formatImageCredit joins creator and credit, tolerating missing parts", () => {
  const img = (u: unknown) => ({ user_defined_fields: u as any });
  assert.equal(
    formatImageCredit(img({ embed_test_creator: "Matt Roberts-ICC", embed_test_credit: "ICC via Getty Images" })),
    "Matt Roberts-ICC / ICC via Getty Images"
  );
  assert.equal(formatImageCredit(img({ embed_test_credit: "ICC via Getty Images" })), "ICC via Getty Images");
  assert.equal(formatImageCredit(img({ embed_test_creator: " A ", embed_test_credit: "" })), "A");
  assert.equal(formatImageCredit(img(null)), "");
  assert.equal(formatImageCredit(null), "");
  assert.equal(formatImageCredit(undefined), "");
});

test("formatImageCaption returns the trimmed caption or empty string", () => {
  const img = (u: unknown) => ({ user_defined_fields: u as any });
  assert.equal(formatImageCaption(img({ embed_test_caption: "  Bumrah celebrates.  " })), "Bumrah celebrates.");
  assert.equal(formatImageCaption(img({ embed_test_caption: "" })), "");
  assert.equal(formatImageCaption(img({ embed_test_caption: 5 })), "");
  assert.equal(formatImageCaption(img(null)), "");
  assert.equal(formatImageCaption(undefined), "");
});

test("isAllowedImageUrl only allows https URLs on known image hosts", () => {
  const ok = "https://dev9-images.csnonprod.com/v3/assets/a/b/c.jpg";
  assert.equal(isAllowedImageUrl(ok), true);
  assert.equal(isAllowedImageUrl("https://eu-images.contentstack.com/v3/assets/x.jpg"), true);
  assert.equal(isAllowedImageUrl("http://dev9-images.csnonprod.com/x.jpg"), false);
  assert.equal(isAllowedImageUrl("https://evil.example.com/x.jpg"), false);
  assert.equal(isAllowedImageUrl("https://images.contentstack.io.evil.com/x.jpg"), false);
  assert.equal(isAllowedImageUrl("https://user:pw@dev9-images.csnonprod.com/x.jpg"), false);
  assert.equal(isAllowedImageUrl("http://169.254.169.254/latest"), false);
  assert.equal(isAllowedImageUrl("not a url"), false);
  assert.equal(isAllowedImageUrl("https://cdn.mine.com/x.jpg", "cdn.mine.com"), true);
  assert.equal(isAllowedImageUrl(ok, "cdn.mine.com"), false);
});
