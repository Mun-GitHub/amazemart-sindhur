"use client";

import Image from "next/image";
import Link from "next/link";
import { fixImageUrl } from "@/lib/utils";
import { BlogPost } from "@/lib/types";
import { slugFromUrl, getPostDate, formatPostDate } from "@/lib/blog";
import { getBlogMessages } from "@/lib/i18n/blog";
import AuthorBadge from "./AuthorBadge";
import { useImageAccess } from "./useImageAccess";

interface BlogCardProps {
  post: BlogPost;
  locale: string;
  showAuthor?: boolean;
}

export default function BlogCard({ post, locale, showAuthor = true }: BlogCardProps) {
  const t = getBlogMessages(locale);
  const date = formatPostDate(getPostDate(post), locale);
  const imageAccess = useImageAccess(post.featured_image?.url);

  return (
    <Link
      href={`/blog/${slugFromUrl(post.url)}`}
      className="group bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 flex flex-col"
    >
      <div className="relative h-56 bg-gray-200 overflow-hidden">
        {post.featured_image?.url && imageAccess === "ok" ? (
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
