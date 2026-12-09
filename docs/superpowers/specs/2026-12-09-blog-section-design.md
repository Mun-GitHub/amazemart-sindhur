# Blog Section Design

## Goal
Add a blog to the app, backed by the Contentstack `blog_post` content type (references `author`, global field `seo`).

## Approach
Follow the existing pattern (like `new-launches`): client-component pages, data fetched through the `/api/contentstack/[...path]` proxy via helpers in `lib/contentstack.ts`. Server rendering was considered and rejected: it breaks from every other page and conflicts with the client-only locale context.

## Data and types
- `lib/types.ts`: add `Author` (`title`, `picture`, `bio?`) and `BlogPost` (`title`, `url`, `author`, `date?`, `featured_image`, `body` JSON RTE, `related_post?`, `is_archived?`, `seo?`, plus standard entry metadata).
- `lib/contentstack.ts`:
  - `getBlogPosts(locale)`: excludes `is_archived: true`, includes `author`, sorted by `date` desc; entries without `date` fall back to `publish_details.time`.
  - `getBlogPostByUrl(slug, locale)`: queries `{"url": "<url>"}` with `include[]=author` and `include[]=related_post`. The stored `url` format (`/<slug>` vs `/blog/<slug>`) is verified against the live stack during implementation.
- Body rendering: `@contentstack/utils` `jsonToHTML`, sanitized with the existing `dompurify`.

## Pages
- `/blog` (`app/blog/page.tsx`): featured first post, grid below. Card: image, title, date, author avatar and name. Loading and empty states. Refetches on locale change.
- `/blog/[slug]` (`app/blog/[slug]/page.tsx`): hero image, title, author and date, rendered body, author box (picture and bio), related posts strip. Sets `document.title` and meta description from `seo`.

## Navigation
Footer "Quick Links" is already CMS-driven (`footer.links`). Add a `Blog` link with `href: /blog` in the footer entry. No code change.

## i18n
`messages/blog/{en-us,fr-fr,es-es}.json` and `lib/i18n/blog.ts`, mirroring `lib/i18n/product.ts`.

## Error handling
- Post not found: "Post not found" page with a link back to `/blog`.
- Missing author or image: omit that element rather than failing.

## Verification
`npm run lint`, `npm run build`, then dev server against the stack: list page, detail page, locale switch, footer link.

## Notes
- The `seo` global field schema is not provided; its shape is read from a live entry.
- The proxy sends `Cache-Control: no-cache`; left unchanged.
- Work happens on branch `feature/blog-section`.
