import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { setPageStand, setRouteStand, standFromPath } from "./stand-context";

/**
 * Keep the stand in telemetry context in step with the URL. Mount once inside the Router.
 * Entering /stands/<n>... sets it; any other route clears it, so stand_number never
 * rides on unrelated pages.
 */
export function useRouteStandSync(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    setRouteStand(standFromPath(pathname));
  }, [pathname]);
}

/**
 * For a page that knows its stand but has no stand in its path
 * (for example /stands/pay/result?stand=3033). Clears on unmount.
 */
export function useStandContext(standNumber: string | null | undefined): void {
  useEffect(() => {
    setPageStand(standNumber);
    return () => setPageStand(undefined);
  }, [standNumber]);
}
