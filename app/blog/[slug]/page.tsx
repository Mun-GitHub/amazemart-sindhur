"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getBlogPostBySlug } from "@/lib/contentstack";
import { fixImageUrl } from "@/lib/utils";
import { BlogPost } from "@/lib/types";
import { getPostDate, formatPostDate, formatImageCredit, formatImageCaption } from "@/lib/blog";
import { getBlogMessages } from "@/lib/i18n/blog";
import { useHeader } from "../../components/HeaderProvider";
import AuthorBadge, { firstAuthor } from "../../components/blog/AuthorBadge";
import BlogCard from "../../components/blog/BlogCard";
import JsonRteBody from "../../components/blog/JsonRteBody";
import { useImageAccess } from "../../components/blog/useImageAccess";

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const { locale } = useHeader();
  const t = getBlogMessages(locale);
  const heroAccess = useImageAccess(post?.featured_image?.url);
  const authorPicAccess = useImageAccess(firstAuthor(post?.author)?.picture?.url);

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
    document.title = post.seo?.meta_title || post.title;
    const description = post.seo?.meta_description;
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
  const imageCaption = formatImageCaption(post.featured_image);
  const imageCredit = formatImageCredit(post.featured_image);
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
          <figure className="mt-8">
            <div className="relative h-72 md:h-96 rounded-2xl overflow-hidden bg-gray-200">
              {heroAccess === "ok" ? (
                <Image
                  src={fixImageUrl(`${post.featured_image.url}?environment=${process.env.NEXT_PUBLIC_CONTENTSTACK_ENVIRONMENT}`)}
                  alt={post.title}
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 768px"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-purple-500 to-indigo-600" />
              )}
            </div>
            {heroAccess === "ok" && (imageCaption || imageCredit) && (
              <figcaption className="mt-2 text-[10px] font-light text-gray-600">
                {imageCaption && <span className="block">{imageCaption}</span>}
                {imageCredit && <em className="block text-[10px] font-light text-gray-500">{imageCredit}</em>}
              </figcaption>
            )}
          </figure>
        )}

        <div className="mt-8">
          <JsonRteBody body={post.body} />
        </div>

        {author?.title && (
          <section className="mt-12 p-6 bg-white rounded-2xl shadow flex gap-4 items-start">
            {author.picture?.url && authorPicAccess === "ok" && (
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
