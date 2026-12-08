import { describe, expect, it } from "vitest";
import { isKumvuraPromoPublicPath, kumvuraPromoCanonicalPath } from "./kumvura-promo-seo";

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
});
