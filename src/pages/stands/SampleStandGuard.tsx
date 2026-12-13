import type { ReactNode } from "react";
import { Navigate, useParams } from "react-router-dom";
import { SAMPLE_STAND_NUMBER } from "@/lib/stand-sales/sample-stand";

/**
 * Wraps every /stands/:standNumber page. The retired sample stand (0000) and any page under it
 * go to Find your stand, even where a more specific :standNumber route would win over /stands/0000/*.
 */
export function SampleStandGuard({ children }: { children: ReactNode }) {
  const { standNumber = "" } = useParams();
  if (standNumber.trim() === SAMPLE_STAND_NUMBER) return <Navigate to="/stands" replace />;
  return <>{children}</>;
}
