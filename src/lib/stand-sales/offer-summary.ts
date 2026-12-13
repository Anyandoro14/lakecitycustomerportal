/** Every message that keeps Continue disabled, in form order, written as a short to-do list. */
export function blockingSummary(errors: Record<string, string>): string[] {
  const lines: string[] = [];
  for (const [key, message] of Object.entries(errors)) {
    const line = key === "accepted" ? "Tick all three Offer to Purchase boxes." : message;
    if (!lines.includes(line)) lines.push(line);
  }
  return lines;
}
