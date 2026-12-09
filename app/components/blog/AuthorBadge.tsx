"use client";

import Image from "next/image";
import { fixImageUrl } from "@/lib/utils";
import { Author, BlogPost } from "@/lib/types";
import { useImageAccess } from "./useImageAccess";

/** `author` is a single reference but may come back as an array. */
export function firstAuthor(author: BlogPost["author"]): Author | undefined {
  if (!author) return undefined;
  return Array.isArray(author) ? author[0] : author;
}

export default function AuthorBadge({ author }: { author: BlogPost["author"] }) {
  const a = firstAuthor(author);
  const access = useImageAccess(a?.picture?.url);
  if (!a?.title) return null;

  return (
    <span className="inline-flex items-center gap-2">
      {a.picture?.url && access === "ok" && (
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
