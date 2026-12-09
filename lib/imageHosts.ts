// Hosts we are willing to probe for image access. Keep in sync with
// `images.remotePatterns` in next.config.mjs.
const DEFAULT_HOSTS = [
  "images.contentstack.io",
  "*-images.contentstack.com",
  "am-api.contentstack.com",
  "dev9-images.csnonprod.com",
  "dev9-assets.csnonprod.com",
  "dev9-dam-assets.csnonprod.com",
  "stag-images.csnonprod.com",
];

function hostMatches(host: string, pattern: string): boolean {
  if (pattern.startsWith("*")) return host.endsWith(pattern.slice(1));
  return host === pattern;
}

/** True only for plain https URLs on an allowed image host (guards the probe route against SSRF). */
export function isAllowedImageUrl(raw: string, configuredHost?: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  const patterns = configuredHost ? [configuredHost] : DEFAULT_HOSTS;
  return patterns.some((p) => hostMatches(u.hostname.toLowerCase(), p));
}
