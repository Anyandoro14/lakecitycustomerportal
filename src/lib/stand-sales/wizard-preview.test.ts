import { describe, expect, it } from "vitest";
import { wizardPreviewActive, wizardPreviewHostAllowed } from "./wizard-preview";

describe("wizard preview", () => {
  it("stays off on a production host unless the flag is on", () => {
    expect(wizardPreviewHostAllowed("portal.lakecity.co.zw")).toBe(false);
    expect(wizardPreviewActive({ host: "portal.lakecity.co.zw", search: "preview=1" })).toBe(false);
    expect(wizardPreviewActive({ host: "portal.lakecity.co.zw", search: "preview=1", flag: "true" })).toBe(true);
    expect(wizardPreviewActive({ host: "localhost", search: "preview=1" })).toBe(true);
    expect(wizardPreviewActive({ host: "id-preview--390f55c7.lovable.app", search: "preview=1" })).toBe(true);
    expect(wizardPreviewActive({ host: "staging.lakecity.co.zw", search: "" })).toBe(false);
  });
});
