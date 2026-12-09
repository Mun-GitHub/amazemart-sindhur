# Blog Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/blog` list page and `/blog/[slug]` detail page backed by the Contentstack `blog_post` content type.

**Architecture:** Client-component pages that fetch through the existing `/api/contentstack/[...path]` proxy via helpers in `lib/contentstack.ts`, matching `new-launches`. Pure logic (URL/slug mapping, filtering, sorting, date fallback) lives in `lib/blog.ts` and is unit tested with Node's built-in test runner. The JSON RTE body is converted with `@contentstack/utils` `jsonToHTML` and sanitized with `dompurify`.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind v4, `@contentstack/utils`, `dompurify`, `node:test` (Node 22).

## Global Constraints

- Branch: all work on `feature/blog-section` (already created; spec already committed).
- Follow the existing pattern: `"use client"` pages, `useHeader()` for `locale`, fetches via the proxy, `include_fallback=true`.
- Detail pages look entries up by the `url` field (not UID).
- List page: exclude `is_archived: true`, newest first by `date`, falling back to `publish_details.time`. No pagination.
- Images: `fixImageUrl(`${url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)` with `next/image`.
- Missing author or image must be omitted, never throw.
- UI strings in `messages/blog/{en-us,fr-fr,es-es}.json`, accessed through `lib/i18n/blog.ts`.
- Footer link is a CMS change (footer entry `links`: `Blog` → `/blog`), not code.
- Do not change the proxy route's caching behavior.
- Commit messages end with: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`

## File Structure

| File | Responsibility |
|---|---|
| `lib/blog.ts` (create) | Pure helpers: `slugFromUrl`, `urlCandidatesForSlug`, `getPostDate`, `prepareBlogList`, `formatPostDate`. No imports from `@/`, so it runs under `node --test`. |
| `lib/blog.test.ts` (create) | Unit tests for `lib/blog.ts`. |
| `lib/types.ts` (modify) | Add `Author`, `BlogPost`, `JsonRteDoc`. |
| `lib/contentstack.ts` (modify) | Extend `fetchViaProxy`; add `getBlogPosts`, `getBlogPostBySlug`. |
| `lib/i18n/blog.ts` + `messages/blog/*.json` (create) | Blog UI strings. |
| `app/components/blog/BlogCard.tsx` (create) | Card for list grid and related strip. |
| `app/components/blog/AuthorBadge.tsx` (create) | Avatar + name (omits avatar if no picture). |
| `app/components/blog/JsonRteBody.tsx` (create) | JSON RTE to sanitized HTML. |
| `app/blog/page.tsx` (create) | List page. |
| `app/blog/[slug]/page.tsx` (create) | Detail page. |
| `app/globals.css` (modify) | `.blog-body` typography (Tailwind v4 preflight removes heading and list styles). |
| `package.json` (modify) | Add `@contentstack/utils` dependency and `test` script. |

---

### Task 1: Types, pure helpers and tests

**Files:**
- Modify: `package.json`, `tsconfig.json`, `lib/types.ts`
- Create: `lib/blog.ts`, `lib/blog.test.ts`

**Interfaces:**
- Produces (used by Tasks 2, 4, 5):
  - `slugFromUrl(url: string): string`
  - `urlCandidatesForSlug(slug: string): string[]`
  - `getPostDate(post: Pick<BlogPost, "date" | "publish_details">): string | undefined`
  - `prepareBlogList(posts: BlogPost[]): BlogPost[]`
  - `formatPostDate(iso: string | undefined, locale: string): string`
  - Types `Author`, `BlogPost`

- [ ] **Step 1: Install the dependency and add the test script**

```bash
npm install @contentstack/utils
```

Edit `package.json` scripts, adding after `"lint": "next lint"`:

```json
    "lint": "next lint",
    "test": "node --test \"lib/**/*.test.ts\""
```

Edit `tsconfig.json` `compilerOptions`, adding (the test file imports `./blog.ts` with its extension, which Node's type stripping requires; `noEmit` is already true so this is allowed):

```json
    "allowImportingTsExtensions": true,
```

- [ ] **Step 2: Add types to the end of `lib/types.ts`**

```ts
export interface Author {
  uid: string;
  title: string;
  picture?: File | null;
  bio?: string;
}

/** Contentstack JSON RTE document (shape is opaque to the app; jsonToHTML consumes it). */
export type JsonRteDoc = Record<string, any>;

export interface BlogPost {
  uid: string;
  title: string;
  url: string;
  locale: string;
  author?: Author | Author[] | null;
  date?: string | null;
  featured_image?: File | null;
  body?: JsonRteDoc | string | null;
  related_post?: BlogPost[] | null;
  is_archived?: boolean;
  seo?: {
    title?: string;
    description?: string;
    [key: string]: any;
  } | null;
  publish_details?: PublishDetails;
  _version?: number;
}
```

- [ ] **Step 3: Write the failing tests**

Create `lib/blog.test.ts`:

```ts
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
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL (`Cannot find module ... lib/blog.ts`).

- [ ] **Step 5: Implement `lib/blog.ts`**

```ts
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
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test`
Expected: PASS, 5 tests.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json lib/types.ts lib/blog.ts lib/blog.test.ts
git commit -m "feat(blog): add blog types and pure helpers with tests

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Data fetching helpers

**Files:**
- Modify: `lib/contentstack.ts` (the `fetchViaProxy` function at the top, plus new functions appended at end)

**Interfaces:**
- Consumes: `prepareBlogList`, `urlCandidatesForSlug` from `./blog` (Task 1); `BlogPost` from `./types`.
- Produces (used by Tasks 4, 5):
  - `getBlogPosts(locale?: string): Promise<BlogPost[]>` (already filtered and sorted)
  - `getBlogPostBySlug(slug: string, locale?: string): Promise<BlogPost | null>`

- [ ] **Step 1: Extend `fetchViaProxy` with an optional query suffix**

Replace the signature and URL line:

```ts
async function fetchViaProxy(contentType: string, locale: string = 'en-us', extraQuery: string = '') {
```

```ts
  const response = await fetch(`${baseUrl}/api/contentstack/content_types/${contentType}/entries?environment=${environment}&locale=${locale}&include_fallback=true${extraQuery}`, {
```

Existing callers pass two arguments, so they are unaffected.

- [ ] **Step 2: Add imports at the top of the file (after the existing imports)**

```ts
import { prepareBlogList, urlCandidatesForSlug } from "./blog";
import type { BlogPost } from "./types";
```

- [ ] **Step 3: Append the blog helpers to the end of `lib/contentstack.ts`**

```ts
// Fetch all non-archived blog posts, newest first
export async function getBlogPosts(locale: string = 'en-us'): Promise<BlogPost[]> {
  try {
    const result = await fetchViaProxy('blog_post', locale, '&include[]=author');
    return prepareBlogList(result.entries || []);
  } catch (error) {
    console.error('Error fetching blog posts via proxy:', error);
    return [];
  }
}

// Fetch a single blog post by its URL slug (e.g. "my-post")
export async function getBlogPostBySlug(slug: string, locale: string = 'en-us'): Promise<BlogPost | null> {
  try {
    const query = encodeURIComponent(JSON.stringify({ url: { $in: urlCandidatesForSlug(slug) } }));
    const result = await fetchViaProxy(
      'blog_post',
      locale,
      `&include[]=author&include[]=related_post&query=${query}`
    );
    const post: BlogPost | undefined = result.entries?.[0];
    if (!post) return null;
    // Related posts must not point back to archived entries
    if (post.related_post) {
      post.related_post = post.related_post.filter((p) => p && !p.is_archived);
    }
    return post;
  } catch (error) {
    console.error('Error fetching blog post by slug:', error);
    return null;
  }
}
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add lib/contentstack.ts
git commit -m "feat(blog): add blog post fetch helpers

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: i18n messages

**Files:**
- Create: `messages/blog/en-us.json`, `messages/blog/fr-fr.json`, `messages/blog/es-es.json`, `lib/i18n/blog.ts`

**Interfaces:**
- Produces (used by Tasks 4, 5): `getBlogMessages(locale: string): BlogMessages` with keys `blog`, `loading`, `noPosts`, `noPostsDescription`, `by`, `latestPost`, `readMore`, `postNotFound`, `postNotFoundDescription`, `backToBlog`, `aboutTheAuthor`, `relatedPosts`.

- [ ] **Step 1: Create `messages/blog/en-us.json`**

```json
{
  "blog": "Blog",
  "loading": "Loading posts...",
  "noPosts": "No Posts Yet",
  "noPostsDescription": "Check back soon for new articles.",
  "by": "By",
  "latestPost": "Latest post",
  "readMore": "Read more",
  "postNotFound": "Post Not Found",
  "postNotFoundDescription": "The post you're looking for doesn't exist.",
  "backToBlog": "Back to Blog",
  "aboutTheAuthor": "About the author",
  "relatedPosts": "Related posts"
}
```

- [ ] **Step 2: Create `messages/blog/fr-fr.json`**

```json
{
  "blog": "Blog",
  "loading": "Chargement des articles...",
  "noPosts": "Aucun article pour le moment",
  "noPostsDescription": "Revenez bientôt pour de nouveaux articles.",
  "by": "Par",
  "latestPost": "Dernier article",
  "readMore": "Lire la suite",
  "postNotFound": "Article introuvable",
  "postNotFoundDescription": "L'article que vous recherchez n'existe pas.",
  "backToBlog": "Retour au blog",
  "aboutTheAuthor": "À propos de l'auteur",
  "relatedPosts": "Articles similaires"
}
```

- [ ] **Step 3: Create `messages/blog/es-es.json`**

```json
{
  "blog": "Blog",
  "loading": "Cargando artículos...",
  "noPosts": "Aún no hay artículos",
  "noPostsDescription": "Vuelve pronto para ver nuevos artículos.",
  "by": "Por",
  "latestPost": "Último artículo",
  "readMore": "Leer más",
  "postNotFound": "Artículo no encontrado",
  "postNotFoundDescription": "El artículo que buscas no existe.",
  "backToBlog": "Volver al blog",
  "aboutTheAuthor": "Sobre el autor",
  "relatedPosts": "Artículos relacionados"
}
```

- [ ] **Step 4: Create `lib/i18n/blog.ts`**

```ts
import enUs from "@/messages/blog/en-us.json";
import frFr from "@/messages/blog/fr-fr.json";
import esEs from "@/messages/blog/es-es.json";

export type BlogMessages = typeof enUs;

const messages: Record<string, BlogMessages> = {
  "en-us": enUs,
  "fr-fr": frFr,
  "es-es": esEs,
};

export function getBlogMessages(locale: string): BlogMessages {
  return messages[locale] ?? messages["en-us"];
}
```

- [ ] **Step 5: Type-check and commit**

Run: `npx tsc --noEmit`
Expected: no errors.

```bash
git add messages/blog lib/i18n/blog.ts
git commit -m "feat(blog): add blog i18n messages

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: List page and shared components

**Files:**
- Create: `app/components/blog/AuthorBadge.tsx`, `app/components/blog/BlogCard.tsx`, `app/blog/page.tsx`

**Interfaces:**
- Consumes: `getBlogPosts` (Task 2); `getBlogMessages` (Task 3); `slugFromUrl`, `getPostDate`, `formatPostDate` (Task 1); `useHeader` from `app/components/HeaderProvider`.
- Produces (used by Task 5):
  - `<AuthorBadge author={Author | Author[] | null | undefined} />`
  - `<BlogCard post={BlogPost} locale={string} showAuthor?={boolean} />`
  - exported helper `firstAuthor(author: BlogPost["author"]): Author | undefined` from `AuthorBadge.tsx`

- [ ] **Step 1: Create `app/components/blog/AuthorBadge.tsx`**

```tsx
import Image from "next/image";
import { fixImageUrl } from "@/lib/utils";
import { Author, BlogPost } from "@/lib/types";

/** `author` is a single reference but may come back as an array. */
export function firstAuthor(author: BlogPost["author"]): Author | undefined {
  if (!author) return undefined;
  return Array.isArray(author) ? author[0] : author;
}

export default function AuthorBadge({ author }: { author: BlogPost["author"] }) {
  const a = firstAuthor(author);
  if (!a?.title) return null;

  return (
    <span className="inline-flex items-center gap-2">
      {a.picture?.url && (
        <Image
          src={fixImageUrl(`${a.picture.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
          alt={a.title}
          width={28}
          height={28}
          className="w-7 h-7 rounded-full object-cover"
        />
      )}
      <span className="text-sm text-gray-700">{a.title}</span>
    </span>
  );
}
```

- [ ] **Step 2: Create `app/components/blog/BlogCard.tsx`**

```tsx
import Image from "next/image";
import Link from "next/link";
import { fixImageUrl } from "@/lib/utils";
import { BlogPost } from "@/lib/types";
import { slugFromUrl, getPostDate, formatPostDate } from "@/lib/blog";
import { getBlogMessages } from "@/lib/i18n/blog";
import AuthorBadge from "./AuthorBadge";

interface BlogCardProps {
  post: BlogPost;
  locale: string;
  showAuthor?: boolean;
}

export default function BlogCard({ post, locale, showAuthor = true }: BlogCardProps) {
  const t = getBlogMessages(locale);
  const date = formatPostDate(getPostDate(post), locale);

  return (
    <Link
      href={`/blog/${slugFromUrl(post.url)}`}
      className="group bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 flex flex-col"
    >
      <div className="relative h-56 bg-gray-200 overflow-hidden">
        {post.featured_image?.url ? (
          <Image
            src={fixImageUrl(`${post.featured_image.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
            alt={post.title}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-indigo-600">
            <span className="text-white text-xl font-bold px-4 text-center">{post.title}</span>
          </div>
        )}
      </div>
      <div className="p-5 flex flex-col gap-3 flex-1">
        <h2 className="text-xl font-bold text-gray-900 group-hover:text-purple-600 transition-colors">
          {post.title}
        </h2>
        <div className="mt-auto flex items-center justify-between gap-2">
          {showAuthor ? <AuthorBadge author={post.author} /> : <span />}
          {date && <span className="text-xs text-gray-500">{date}</span>}
        </div>
        <span className="text-sm font-medium text-purple-600">{t.readMore} →</span>
      </div>
    </Link>
  );
}
```

- [ ] **Step 3: Create `app/blog/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { getBlogPosts } from "@/lib/contentstack";
import { fixImageUrl } from "@/lib/utils";
import { BlogPost } from "@/lib/types";
import { slugFromUrl, getPostDate, formatPostDate } from "@/lib/blog";
import { getBlogMessages } from "@/lib/i18n/blog";
import { useHeader } from "../components/HeaderProvider";
import BlogCard from "../components/blog/BlogCard";
import AuthorBadge from "../components/blog/AuthorBadge";

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const { locale } = useHeader();
  const t = getBlogMessages(locale);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setPosts(await getBlogPosts(locale));
      setLoading(false);
    }
    load();
  }, [locale]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t.loading}</p>
        </div>
      </main>
    );
  }

  if (posts.length === 0) {
    return (
      <main className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">{t.blog}</h1>
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{t.noPosts}</h2>
            <p className="text-gray-600">{t.noPostsDescription}</p>
          </div>
        </div>
      </main>
    );
  }

  const [featured, ...rest] = posts;
  const featuredDate = formatPostDate(getPostDate(featured), locale);

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">{t.blog}</h1>

        <Link
          href={`/blog/${slugFromUrl(featured.url)}`}
          className="group grid md:grid-cols-2 bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow duration-300 mb-10"
        >
          <div className="relative h-64 md:h-80 bg-gray-200">
            {featured.featured_image?.url ? (
              <Image
                src={fixImageUrl(`${featured.featured_image.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
                alt={featured.title}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-purple-500 to-indigo-600" />
            )}
          </div>
          <div className="p-8 flex flex-col justify-center gap-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-purple-600">{t.latestPost}</span>
            <h2 className="text-3xl font-bold text-gray-900 group-hover:text-purple-600 transition-colors">
              {featured.title}
            </h2>
            <div className="flex items-center gap-4">
              <AuthorBadge author={featured.author} />
              {featuredDate && <span className="text-sm text-gray-500">{featuredDate}</span>}
            </div>
            <span className="text-sm font-medium text-purple-600">{t.readMore} →</span>
          </div>
        </Link>

        {rest.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rest.map((post) => (
              <BlogCard key={post.uid} post={post} locale={locale} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Lint and type-check**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors (existing warnings in other files are acceptable; note any new ones in these files and fix them).

- [ ] **Step 5: Commit**

```bash
git add app/components/blog app/blog/page.tsx
git commit -m "feat(blog): add blog list page and card components

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Detail page and JSON RTE rendering

**Files:**
- Create: `app/components/blog/JsonRteBody.tsx`, `app/blog/[slug]/page.tsx`
- Modify: `app/globals.css` (append)

**Interfaces:**
- Consumes: `getBlogPostBySlug` (Task 2); `getBlogMessages` (Task 3); `firstAuthor`, `AuthorBadge`, `BlogCard` (Task 4); `getPostDate`, `formatPostDate` (Task 1).
- Produces: `<JsonRteBody body={BlogPost["body"]} />`

- [ ] **Step 1: Create `app/components/blog/JsonRteBody.tsx`**

`jsonToHTML` mutates the entry in place, replacing the JSON at each path with an HTML string. Wrap the body in a throwaway object so the original post is not mutated, and sanitize the output.

```tsx
"use client";

import { useMemo } from "react";
import DOMPurify from "dompurify";
import { jsonToHTML } from "@contentstack/utils";
import { BlogPost } from "@/lib/types";

export default function JsonRteBody({ body }: { body: BlogPost["body"] }) {
  const html = useMemo(() => {
    if (!body) return "";
    // Plain HTML string (e.g. non-JSON RTE content): sanitize and use as is
    if (typeof body === "string") return DOMPurify.sanitize(body);
    try {
      const wrapper: { body: any } = { body: structuredClone(body) };
      jsonToHTML({ entry: wrapper, paths: ["body"] });
      return DOMPurify.sanitize(typeof wrapper.body === "string" ? wrapper.body : "");
    } catch (error) {
      console.error("Error rendering blog body:", error);
      return "";
    }
  }, [body]);

  if (!html) return null;
  return <div className="blog-body" dangerouslySetInnerHTML={{ __html: html }} />;
}
```

- [ ] **Step 2: Append `.blog-body` styles to `app/globals.css`**

```css
/* Blog post body (Tailwind v4 preflight strips heading/list/quote styles) */
.blog-body { color: #374151; line-height: 1.75; font-size: 1.0625rem; }
.blog-body > * + * { margin-top: 1.25rem; }
.blog-body h1, .blog-body h2, .blog-body h3, .blog-body h4 { color: #111827; font-weight: 700; line-height: 1.3; margin-top: 2rem; }
.blog-body h1 { font-size: 2rem; }
.blog-body h2 { font-size: 1.625rem; }
.blog-body h3 { font-size: 1.25rem; }
.blog-body a { color: #7c3aed; text-decoration: underline; }
.blog-body ul { list-style: disc; padding-left: 1.5rem; }
.blog-body ol { list-style: decimal; padding-left: 1.5rem; }
.blog-body blockquote { border-left: 4px solid #c4b5fd; padding-left: 1rem; color: #4b5563; font-style: italic; }
.blog-body img { max-width: 100%; height: auto; border-radius: 0.75rem; }
.blog-body pre, .blog-body code { background: #f3f4f6; border-radius: 0.375rem; font-size: 0.9em; }
.blog-body code { padding: 0.125rem 0.375rem; }
.blog-body pre { padding: 1rem; overflow-x: auto; }
```

- [ ] **Step 3: Create `app/blog/[slug]/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getBlogPostBySlug } from "@/lib/contentstack";
import { fixImageUrl } from "@/lib/utils";
import { BlogPost } from "@/lib/types";
import { getPostDate, formatPostDate } from "@/lib/blog";
import { getBlogMessages } from "@/lib/i18n/blog";
import { useHeader } from "../../components/HeaderProvider";
import AuthorBadge, { firstAuthor } from "../../components/blog/AuthorBadge";
import BlogCard from "../../components/blog/BlogCard";
import JsonRteBody from "../../components/blog/JsonRteBody";

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const { locale } = useHeader();
  const t = getBlogMessages(locale);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setPost(await getBlogPostBySlug(slug, locale));
      setLoading(false);
    }
    load();
  }, [slug, locale]);

  // SEO: title and meta description from the `seo` global field
  useEffect(() => {
    if (!post) return;
    document.title = post.seo?.title || post.title;
    const description = post.seo?.description;
    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "description");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", description);
    }
  }, [post]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-3xl mx-auto px-4 text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">{t.loading}</p>
        </div>
      </main>
    );
  }

  if (!post) {
    return (
      <main className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-3xl mx-auto px-4 text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{t.postNotFound}</h1>
          <p className="text-gray-600 mb-6">{t.postNotFoundDescription}</p>
          <Link href="/blog" className="text-purple-600 font-medium hover:underline">
            ← {t.backToBlog}
          </Link>
        </div>
      </main>
    );
  }

  const date = formatPostDate(getPostDate(post), locale);
  const author = firstAuthor(post.author);
  const related = (post.related_post || []).filter((p) => p && p.url);

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href="/blog" className="text-sm text-purple-600 font-medium hover:underline">
          ← {t.backToBlog}
        </Link>

        <h1 className="mt-4 text-4xl font-bold text-gray-900 leading-tight">{post.title}</h1>
        <div className="mt-4 flex items-center gap-4">
          <AuthorBadge author={post.author} />
          {date && <span className="text-sm text-gray-500">{date}</span>}
        </div>

        {post.featured_image?.url && (
          <div className="relative mt-8 h-72 md:h-96 rounded-2xl overflow-hidden bg-gray-200">
            <Image
              src={fixImageUrl(`${post.featured_image.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
              alt={post.title}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
        )}

        <div className="mt-8">
          <JsonRteBody body={post.body} />
        </div>

        {author?.title && (
          <section className="mt-12 p-6 bg-white rounded-2xl shadow flex gap-4 items-start">
            {author.picture?.url && (
              <Image
                src={fixImageUrl(`${author.picture.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
                alt={author.title}
                width={64}
                height={64}
                className="w-16 h-16 rounded-full object-cover flex-shrink-0"
              />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.aboutTheAuthor}</p>
              <p className="text-lg font-bold text-gray-900">{author.title}</p>
              {author.bio && <p className="mt-1 text-sm text-gray-600">{author.bio}</p>}
            </div>
          </section>
        )}
      </article>

      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.relatedPosts}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((p) => (
              <BlogCard key={p.uid} post={p} locale={locale} showAuthor={false} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
```

- [ ] **Step 4: Lint, type-check and build**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all succeed; build output lists `/blog` and `/blog/[slug]` routes.

- [ ] **Step 5: Commit**

```bash
git add app/components/blog/JsonRteBody.tsx "app/blog/[slug]/page.tsx" app/globals.css
git commit -m "feat(blog): add blog detail page with JSON RTE rendering

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Verify against the live stack

**Files:** none expected; fix anything found in the files above.

- [ ] **Step 1: Confirm the stack has publishable content**

In Contentstack, confirm at least 2 `blog_post` entries (each with an author) are published to the environment in `NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT`, one with a `related_post` and one with `is_archived: true`. The delivery token must be able to read `blog_post` and `author`.

- [ ] **Step 2: Run the dev server and exercise the pages**

Run: `npm run dev`, then open `http://localhost:3000/blog`.

Check:
1. The list shows a featured post and a grid; the archived post is absent; order is newest first.
2. Clicking a card opens `/blog/<slug>`; the body renders with headings, links and images; the author box and related posts appear.
3. A bogus slug (`/blog/does-not-exist`) shows "Post Not Found".
4. Switching the language dropdown to French or Spanish re-fetches, and UI strings change.
5. The browser tab title matches `seo.title` (or the post title).

- [ ] **Step 3: Check the stored URL format**

If a detail page returns "Post Not Found" for a post that exists, inspect the entry's `url` value in the network tab (`/api/contentstack/content_types/blog_post/entries`). `urlCandidatesForSlug` handles `/blog/<slug>` and `/<slug>`; if the stack stores something else, adjust `slugFromUrl` and `urlCandidatesForSlug` in `lib/blog.ts`, update `lib/blog.test.ts` first, and rerun `npm test`.

- [ ] **Step 4: Check the `seo` shape**

Inspect `post.seo` in the network response. If the global field's keys differ from `title` and `description` (for example `seo_title`), update the `seo` type in `lib/types.ts` and the `useEffect` in `app/blog/[slug]/page.tsx`.

- [ ] **Step 5: Add the footer link in the CMS (no code)**

In the footer entry (all locales), add a link to `links`: title `Blog`, href `/blog`. Publish. Confirm it appears under "Quick Links" and highlights on `/blog` pages.

- [ ] **Step 6: Final checks and commit any fixes**

Run: `npm test && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass.

```bash
git add -A
git commit -m "fix(blog): adjustments from live-stack verification

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

(Skip the commit if there were no changes.)

---

## Self-Review Notes

- **Spec coverage:** types (T1), fetch helpers with archived filter, sort, `include[]=author`, related (T2), url-based detail lookup (T1/T2), list with featured and grid (T4), detail with body, author box, related, SEO (T5), i18n (T3), footer via CMS (T6), error handling for missing post/author/image (T4/T5), verification (T6). The spec's "verify url format against live stack" is covered by tolerant candidates plus T6 Step 3.
- **Deviation from spec:** archived filtering is done client-side in `prepareBlogList` rather than in the CDA query, because it is unit-testable and avoids relying on `$ne` semantics for entries where the boolean is unset.
- **Type consistency:** `getBlogPosts`, `getBlogPostBySlug`, `getBlogMessages`, `slugFromUrl`, `urlCandidatesForSlug`, `getPostDate`, `prepareBlogList`, `formatPostDate`, `firstAuthor` are used with the same names and signatures across tasks.
