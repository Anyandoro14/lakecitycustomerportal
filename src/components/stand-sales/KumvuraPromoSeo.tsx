import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  applyKumvuraPromoSeo,
  applyLakeCityPortalSeo,
  isKumvuraPromoPublicPath,
} from "@/lib/stand-sales/kumvura-promo-seo";

/** Applies Kumvura marketing SEO on the public map and stand detail routes. */
export function KumvuraPromoSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isKumvuraPromoPublicPath(pathname)) return undefined;

    applyKumvuraPromoSeo(pathname);
    return () => applyLakeCityPortalSeo();
  }, [pathname]);

  return null;
}
