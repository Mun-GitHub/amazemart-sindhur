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
      const wrapper: any = { uid: "blog-body", body: structuredClone(body) };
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
