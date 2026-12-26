import { describe, expect, it } from "vitest";
import { applyKumvuraPromoSeo, isKumvuraPromoPublicPath, kumvuraPromoCanonicalPath, LAKEVIEW_PROMO_SEO, LOW_DENSITY_SEO } from "./kumvura-promo-seo";

describe("Kumvura promo SEO paths", () => {
  it("targets the map and four-digit stand detail URLs", () => {
    expect(kumvuraPromoCanonicalPath("/stands")).toBe("/stands/");
    expect(kumvuraPromoCanonicalPath("/stands/")).toBe("/stands/");
    expect(kumvuraPromoCanonicalPath("/stands/3087")).toBe("/stands/3087");
    expect(kumvuraPromoCanonicalPath("/stands/3087/")).toBe("/stands/3087");
    expect(isKumvuraPromoPublicPath("/stands/3033")).toBe(true);
  });

  it("excludes payment, portal, non-numeric and non-stand routes", () => {
    expect(kumvuraPromoCanonicalPath("/stands/3087/pay")).toBeNull();
    expect(kumvuraPromoCanonicalPath("/stands/3087/portal")).toBeNull();
    expect(kumvuraPromoCanonicalPath("/stands/pay/result")).toBeNull();
    expect(kumvuraPromoCanonicalPath("/stands/30871")).toBeNull();
    expect(kumvuraPromoCanonicalPath("/login")).toBeNull();
  });
  it("applies LakeView and Low Density titles on their respective routes", () => {
    expect(kumvuraPromoCanonicalPath("/stands/lakeview")).toBe("/stands/lakeview");
    expect(kumvuraPromoCanonicalPath("/low-density")).toBe("/low-density");

    applyKumvuraPromoSeo("/stands/lakeview");
    expect(document.title).toBe(LAKEVIEW_PROMO_SEO.title);

    applyKumvuraPromoSeo("/stands/3449");
    expect(document.title).toBe(LAKEVIEW_PROMO_SEO.title);

    applyKumvuraPromoSeo("/low-density");
    expect(document.title).toBe(LOW_DENSITY_SEO.title);
  });
});
