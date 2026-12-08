/** One phrase per existing agreement status; payment always gates the rest. */
export function agreementStatusPhrase(stage: string | null | undefined, agreementStatus?: string | null): string {
  if (stage !== "paid") return "Not ready until payment is confirmed.";
  if (agreementStatus === "acknowledged") return "Printed and awaiting the signed copy.";
  if (agreementStatus === "original_received") return "Received by the lawyers.";
  if (agreementStatus === "countersigned") return "Fully signed.";
  return "Ready to print.";
}
