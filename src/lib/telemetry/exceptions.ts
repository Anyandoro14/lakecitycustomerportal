/**
 * Window-level exception capture (window error + unhandledrejection).
 *
 * Events go through captureEvent, so the consent gate applies: with no stored
 * "granted" choice nothing is sent. PostHog's own exception autocapture is off
 * (config.ts) so these sanitized events are the only $exception source besides
 * the React ErrorBoundary.
 */

import { captureEvent } from "./client";
import { sanitizeExceptionStack, sanitizeExceptionText } from "./sanitize";

const MAX_PER_PAGE = 10;
const IGNORED = [/ResizeObserver loop/i, /^Script error\.?$/i];

type Source = "window_error" | "unhandled_rejection";

let sent = 0;
const seen = new Set<string>();

export function __resetExceptionCaptureForTests(): void {
  sent = 0;
  seen.clear();
}

function errorParts(value: unknown): { type: string; message: string; stack: string } {
  if (value instanceof Error) {
    return { type: value.name || "Error", message: value.message, stack: value.stack ?? "" };
  }
  if (typeof value === "string") return { type: "Error", message: value, stack: "" };
  if (value && typeof value === "object") {
    const maybe = value as { name?: unknown; message?: unknown; stack?: unknown };
    return {
      type: typeof maybe.name === "string" ? maybe.name : "Error",
      message: typeof maybe.message === "string" ? maybe.message : "non_error_object",
      stack: typeof maybe.stack === "string" ? maybe.stack : "",
    };
  }
  return { type: "Error", message: "non_error_value", stack: "" };
}

/** Build and send one sanitized $exception. Exported for unit tests. */
export function captureWindowException(value: unknown, source: Source): void {
  const parts = errorParts(value);
  const message = sanitizeExceptionText(parts.message);
  if (!message || IGNORED.some((re) => re.test(message))) return;
  const type = /^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(parts.type) ? parts.type : "Error";
  const key = `${type}:${message}`;
  if (seen.has(key) || sent >= MAX_PER_PAGE) return;
  seen.add(key);
  sent += 1;
  captureEvent("$exception", {
    $exception_type: type,
    $exception_message: message,
    $exception_stack_trace_raw: sanitizeExceptionStack(parts.stack),
    $exception_handled: false,
    $exception_source: source,
  });
}

/** Attach the listeners once. Returns a function that removes them. */
export function installExceptionCapture(target: Window = window): () => void {
  const onError = (event: ErrorEvent) => captureWindowException(event.error ?? event.message, "window_error");
  const onRejection = (event: PromiseRejectionEvent) => captureWindowException(event.reason, "unhandled_rejection");
  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}
