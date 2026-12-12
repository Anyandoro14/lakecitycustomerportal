import { useRouteStandSync } from "@/lib/telemetry";

/** Renders nothing. Keeps telemetry's stand_number in step with the route. */
export function StandContextSync() {
  useRouteStandSync();
  return null;
}

export default StandContextSync;
