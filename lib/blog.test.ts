import test from "node:test";
import assert from "node:assert/strict";
import {
  slugFromUrl,
  urlCandidatesForSlug,
  getPostDate,
  prepareBlogList,
  formatPostDate,
} from "./blog.ts";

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
