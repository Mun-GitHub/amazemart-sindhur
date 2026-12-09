import type { BlogPost } from "./types.ts";

const PREFIX = "/blog/";

/** "/blog/my-post" | "/my-post" | "my-post" -> "my-post" */
export function slugFromUrl(url: string): string {
  let s = url.trim();
  if (s.startsWith(PREFIX)) s = s.slice(PREFIX.length);
  else if (s.startsWith("/")) s = s.slice(1);
  return s.replace(/\/+$/, "");
}

/** The stack may store the URL with or without the content type's url_prefix. */
export function urlCandidatesForSlug(slug: string): string[] {
  return [`${PREFIX}${slug}`, `/${slug}`];
}

export function getPostDate(
  post: Pick<BlogPost, "date" | "publish_details">
): string | undefined {
  return post.date || post.publish_details?.time || undefined;
}

/** Remove archived posts and sort newest first; undated posts go last. */
export function prepareBlogList(posts: BlogPost[]): BlogPost[] {
  const ts = (p: BlogPost) => {
    const d = getPostDate(p);
    const n = d ? Date.parse(d) : NaN;
    return Number.isNaN(n) ? -Infinity : n;
  };
  return posts
    .filter((p) => !p.is_archived)
    .sort((a, b) => ts(b) - ts(a));
}

export function formatPostDate(iso: string | undefined, locale: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** Descriptive caption from an asset's user-defined fields; "" when not set. */
export function formatImageCaption(
  image: { user_defined_fields?: Record<string, any> | null } | null | undefined
): string {
  const v = image?.user_defined_fields?.embed_test_caption;
  return typeof v === "string" ? v.trim() : "";
}

/** "Creator / Credit" line from an asset's user-defined fields; "" when neither is set. */
export function formatImageCredit(
  image: { user_defined_fields?: Record<string, any> | null } | null | undefined
): string {
  const udf = image?.user_defined_fields;
  const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return [clean(udf?.embed_test_creator), clean(udf?.embed_test_credit)]
    .filter(Boolean)
    .join(" / ");
}
