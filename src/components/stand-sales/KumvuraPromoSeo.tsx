import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyKumvuraPromoSeo, isKumvuraPromoPublicPath } from "@/lib/stand-sales/kumvura-promo-seo";

/** Applies Kumvura marketing SEO on stand-sales public routes. */
export function KumvuraPromoSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (isKumvuraPromoPublicPath(pathname)) {
      applyKumvuraPromoSeo(pathname);
    }
  }, [pathname]);

  return null;
}