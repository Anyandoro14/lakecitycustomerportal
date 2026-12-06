import { describe, expect, it } from "vitest";
import { isKumvuraPromoPublicPath, kumvuraPromoCanonicalPath } from "./kumvura-promo-seo";

describe("Kumvura promo SEO paths", () => {
  it("targets the map landing and numeric stand URLs only", () => {
    expect(kumvuraPromoCanonicalPath("/stands")).toBe("/stands/");
    expect(kumvuraPromoCanonicalPath("/stands/")).toBe("/stands/");
    expect(kumvuraPromoCanonicalPath("/stands/3087")).toBe("/stands/3087");
    expect(kumvuraPromoCanonicalPath("/stands/3087/pay")).toBe("/stands/3087");
    expect(kumvuraPromoCanonicalPath("/stands/pay/result")).toBeNull();
    expect(kumvuraPromoCanonicalPath("/login")).toBeNull();
    expect(isKumvuraPromoPublicPath("/stands/3033")).toBe(true);
    expect(isKumvuraPromoPublicPath("/stands/pay/result")).toBe(false);
  });
});