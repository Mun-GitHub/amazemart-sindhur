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
import { useImageAccess } from "../components/blog/useImageAccess";

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const { locale } = useHeader();
  const t = getBlogMessages(locale);
  const featuredImageAccess = useImageAccess(posts[0]?.featured_image?.url);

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
            {featured.featured_image?.url && featuredImageAccess === "ok" ? (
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
