/** SEO + Open Graph for public Kumvura stand-sales URLs (marketing shares). */

export const KUMVURA_PROMO_ORIGIN = "https://lakecity.standledger.io";

export const KUMVURA_PROMO_SEO = {
  title: "Kumvura Estate Promo – Select Your Stand | LakeCity",
  description:
    "Kumvura Estate Promo by LakeCity. Browse available stands, pick yours and reserve it online.",
  imagePath: "/og-kumvura-estate-promo.jpg",
  siteName: "LakeCity",
} as const;

const STAND_NUMBER = /^\d{4}$/;

export function kumvuraPromoCanonicalPath(pathname: string): string | null {
  const path = pathname.split("?")[0] ?? pathname;
  if (path === "/stands" || path === "/stands/") return "/stands/";
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "stands" || parts.length < 2) return null;
  const standNumber = parts[1];
  if (!STAND_NUMBER.test(standNumber)) return null;
  return `/stands/${standNumber}`;
}

export function isKumvuraPromoPublicPath(pathname: string): boolean {
  return kumvuraPromoCanonicalPath(pathname) !== null;
}

function setMeta(selector: string, content: string, attr: "content" | "href" = "content") {
  let el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (!el) {
    const isLink = selector.startsWith('link[rel="canonical"]');
    el = document.createElement(isLink ? "link" : "meta");
    if (isLink) {
      (el as HTMLLinkElement).rel = "canonical";
    } else {
      const name = selector.match(/\[(?:name|property)="([^"]+)"\]/)?.[1];
      if (name) {
        if (selector.includes("property=")) el.setAttribute("property", name);
        else el.setAttribute("name", name);
      }
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr, content);
}

/** Update document title + social tags for crawlers that execute JS after load. */
export function applyKumvuraPromoSeo(pathname: string = window.location.pathname) {
  const canonicalPath = kumvuraPromoCanonicalPath(pathname);
  if (!canonicalPath) return;

  const { title, description, imagePath, siteName } = KUMVURA_PROMO_SEO;
  const url = `${KUMVURA_PROMO_ORIGIN}${canonicalPath}`;
  const image = `${KUMVURA_PROMO_ORIGIN}${imagePath}`;

  document.title = title;

  setMeta('meta[name="title"]', title);
  setMeta('meta[name="description"]', description);
  setMeta('link[rel="canonical"]', url, "href");

  setMeta('meta[property="og:type"]', "website");
  setMeta('meta[property="og:url"]', url);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[property="og:site_name"]', siteName);
  setMeta('meta[property="og:image"]', image);
  setMeta('meta[property="og:image:width"]', "1200");
  setMeta('meta[property="og:image:height"]', "630");

  setMeta('meta[name="twitter:card"]', "summary_large_image");
  setMeta('meta[name="twitter:url"]', url);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
  setMeta('meta[name="twitter:image"]', image);
}