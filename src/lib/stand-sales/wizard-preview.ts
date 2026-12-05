const PREVIEW_PARAM = "preview";

export function wizardPreviewHostAllowed(host: string, flag?: string): boolean {
  if (flag === "true") return true;
  if (flag === "false") return false;
  const name = host.trim().toLowerCase();
  if (name === "localhost" || name === "127.0.0.1" || name === "[::1]") return true;
  if (name.includes("id-preview--")) return true;
  if (name.startsWith("staging.") || name.includes(".staging.")) return true;
  return false;
}

export function wizardPreviewRequested(search: string): boolean {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return params.get(PREVIEW_PARAM) === "1";
}

export function wizardPreviewActive(input: { host: string; search: string; flag?: string }): boolean {
  return wizardPreviewRequested(input.search) && wizardPreviewHostAllowed(input.host, input.flag);
}
