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
