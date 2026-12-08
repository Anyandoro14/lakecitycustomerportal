/** SEO and Open Graph metadata for the public Kumvura stand-sales routes. */

export const KUMVURA_PROMO_ORIGIN = "https://lakecity.standledger.io";

export const KUMVURA_PROMO_SEO = {
  title: "Kumvura Estate Release – Select Your Stand | LakeCity",
  description: "Kumvura Estate Release by LakeCity. Browse available stands, pick yours and reserve it online.",
  imagePath: "/og-kumvura-estate-release.jpg",
  imageType: "image/jpeg",
  siteName: "LakeCity",
} as const;

const LAKECITY_PORTAL_SEO = {
  title: "LakeCity Portal – Manage Your Stand & Payments",
  description: "Sign in to your LakeCity account to view stand details, track payments, and access important documents. Secure, mobile-friendly customer portal.",
  socialDescription: "Access your LakeCity account to view stand information, payment schedules, and documents. Trusted by property owners.",
  imagePath: "/og-image.png",
  imageType: "image/png",
  siteName: "LakeCity Portal",
} as const;

export function kumvuraPromoCanonicalPath(pathname: string): string | null {
  const path = (pathname.split(/[?#]/)[0] ?? pathname).replace(/\/+$/, "") || "/";
  if (path === "/stands") return "/stands/";

  const match = /^\/stands\/(\d{4})$/.exec(path);
  return match ? `/stands/${match[1]}` : null;
}

export function isKumvuraPromoPublicPath(pathname: string): boolean {
  return kumvuraPromoCanonicalPath(pathname) !== null;
}

function setMeta(selector: string, content: string, attribute: "content" | "href" = "content") {
  let element = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (!element) {
    const isCanonical = selector === 'link[rel="canonical"]';
    element = document.createElement(isCanonical ? "link" : "meta");
    if (isCanonical) {
      (element as HTMLLinkElement).rel = "canonical";
    } else {
      const key = selector.match(/\[(?:name|property)="([^"]+)"\]/)?.[1];
      if (key) element.setAttribute(selector.includes("property=") ? "property" : "name", key);
    }
    document.head.appendChild(element);
  }
  element.setAttribute(attribute, content);
}

type SeoValues = {
  title: string;
  description: string;
  socialDescription: string;
  canonicalPath: string;
  imagePath: string;
  imageType: string;
  siteName: string;
};

function applySeo(values: SeoValues) {
  const url = `${KUMVURA_PROMO_ORIGIN}${values.canonicalPath}`;
  const image = `${KUMVURA_PROMO_ORIGIN}${values.imagePath}`;

  document.title = values.title;
  setMeta('meta[name="title"]', values.title);
  setMeta('meta[name="description"]', values.description);
  setMeta('link[rel="canonical"]', url, "href");
  setMeta('meta[property="og:type"]', "website");
  setMeta('meta[property="og:url"]', url);
  setMeta('meta[property="og:title"]', values.title);
  setMeta('meta[property="og:description"]', values.socialDescription);
  setMeta('meta[property="og:site_name"]', values.siteName);
  setMeta('meta[property="og:image"]', image);
  setMeta('meta[property="og:image:width"]', "1200");
  setMeta('meta[property="og:image:height"]', "630");
  setMeta('meta[property="og:image:type"]', values.imageType);
  setMeta('meta[name="twitter:card"]', "summary_large_image");
  setMeta('meta[name="twitter:url"]', url);
  setMeta('meta[name="twitter:title"]', values.title);
  setMeta('meta[name="twitter:description"]', values.socialDescription);
  setMeta('meta[name="twitter:image"]', image);
}

export function applyKumvuraPromoSeo(pathname: string = window.location.pathname) {
  const canonicalPath = kumvuraPromoCanonicalPath(pathname);
  if (!canonicalPath) return;

  applySeo({
    ...KUMVURA_PROMO_SEO,
    socialDescription: KUMVURA_PROMO_SEO.description,
    canonicalPath,
  });
}

export function applyLakeCityPortalSeo() {
  applySeo({ ...LAKECITY_PORTAL_SEO, canonicalPath: "/" });
}
