export type WizardStepName = "stands" | "contact" | "offer" | "pay" | "welcome" | "portal";

/** Where Back may go. After a successful payment it must not reopen payment. */
export function wizardBackTarget(input: {
  step: WizardStepName;
  standNumber: string;
  paid: boolean;
}): { href: string } | { inPage: "contact" } | null {
  if (input.step === "stands") return null;
  if (input.step === "contact") return { href: "/stands" };
  if (input.step === "offer") return { inPage: "contact" };
  if (input.step === "pay") {
    if (input.paid) return null;
    return { href: `/stands/${input.standNumber}` };
  }
  if (input.step === "welcome") return null;
  if (input.step === "portal") return { href: `/stands/${input.standNumber}/welcome` };
  return null;
}
