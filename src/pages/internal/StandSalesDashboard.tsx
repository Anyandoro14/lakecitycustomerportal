import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import InternalNav from "@/components/InternalNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ZikimallConfirmPanel, type ZikimallHoldRow } from "@/components/stand-sales/ZikimallConfirmPanel";
import { supabase } from "@/integrations/supabase/client";
import { standSalesApi } from "@/lib/stand-sales/api";
import { getDueNowCents } from "@/lib/stand-sales/due-now";

interface QueueRow {
  reference: string;
  standNumber: string;
  status: string;
  cardStatus: number | null;
  createdAt: string;
  held: boolean;
  canDismiss: boolean;
}

function isStand0000Preview() {
  if (!import.meta.env.DEV) return false;
  return new URLSearchParams(window.location.search).get("preview") === "stand-0000";
}

export default function StandSalesDashboard() {
  const navigate = useNavigate();
  const preview = isStand0000Preview();
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<QueueRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [holds, setHolds] = useState<ZikimallHoldRow[]>([]);
  const [dueNowCents, setDueNowCents] = useState(getDueNowCents());
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const previewHeld = preview && new URLSearchParams(window.location.search).get("held") === "1";

  async function load() {
    const { data, error: queueError } = await supabase.functions.invoke("stand-sales", { body: { action: "staff-queue" } });
    if (queueError || data?.error) {
      setError(data?.error || queueError?.message || "Could not load the queue.");
      setRows([]);
      return;
    }
    setRows(data.rows ?? []);
    setError(null);
  }

  useEffect(() => {
    if (preview) {
      setEmail("LakeCity staff");
      setRows([]);
      setHolds(previewHeld ? [{ applicationId: "preview-0000", standNumber: "0000", fullName: "Preview buyer", expiresAt: "2026-12-03T17:52:00.000Z" }] : []);
      setDueNowCents(getDueNowCents());
      setReady(true);
      return;
    }
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userEmail = session?.user.email?.toLowerCase() || "";
      if (!session || !userEmail.endsWith("@lakecity.co.zw")) {
        navigate("/internal-login");
        return;
      }
      const { data: staff } = await supabase.from("internal_users").select("id").eq("user_id", session.user.id).maybeSingle();
      if (!staff) {
        navigate("/internal-login");
        return;
      }
      setEmail(userEmail);
      setReady(true);
      await load();
      try {
        const held = await standSalesApi.staffZikimallHolds();
        setHolds(held.rows ?? []);
        setDueNowCents(held.dueNowCents ?? getDueNowCents());
      } catch (err) {
        setConfirmError(err instanceof Error ? err.message : "Could not load ZikiMall holds.");
      }
    })();
  }, [navigate, preview, previewHeld]);

  async function dismiss(reference: string) {
    setError(null);
    try {
      await standSalesApi.staffDismiss(reference);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not dismiss that attempt.");
    }
  }

  async function confirmHold(row: ZikimallHoldRow, reference: string, amountCents: number) {
    if (preview) return;
    setConfirmBusy(true);
    setConfirmError(null);
    setConfirmNotice(null);
    try {
      const result = await standSalesApi.staffConfirmZikimall({ applicationId: row.applicationId, reference, amountCents });
      setConfirmNotice(`Payment confirmed for stand ${result.standNumber}.`);
      const held = await standSalesApi.staffZikimallHolds();
      setHolds(held.rows ?? []);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm that payment.");
    } finally {
      setConfirmBusy(false);
    }
  }

  if (!ready) return <div className="grid min-h-screen place-items-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Checking staff access" /></div>;

  return (
    <div className="min-h-screen bg-background" data-testid="stand-sales-staff">
      <InternalNav currentPage="stand-sales" />
      <main className="container space-y-6 py-8">
        <div>
          <h1 className="font-display text-3xl">Stand sales</h1>
          <p className="text-sm text-muted-foreground">Signed in as {email}. Dismiss releases a buyer blocked by a held payment. Approved payments stay.</p>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Stand</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Card status</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(rows ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>No payments need attention.</TableCell>
                  </TableRow>
                )}
                {(rows ?? []).map((row) => (
                  <TableRow key={row.reference} data-testid={`staff-row-${row.reference}`}>
                    <TableCell>{row.reference}</TableCell>
                    <TableCell>{row.standNumber}</TableCell>
                    <TableCell>{row.held ? "Held for Accounts" : row.status}</TableCell>
                    <TableCell>{row.cardStatus ?? "—"}</TableCell>
                    <TableCell>{row.createdAt?.slice(0, 16).replace("T", " ")}</TableCell>
                    <TableCell>
                      {row.canDismiss && <Button size="sm" variant="outline" onClick={() => void dismiss(row.reference)}>Dismiss</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <ZikimallConfirmPanel
          rows={holds}
          dueNowCents={dueNowCents}
          busy={confirmBusy}
          error={confirmError}
          notice={confirmNotice}
          onConfirm={(row, reference, amountCents) => void confirmHold(row, reference, amountCents)}
        />
      </main>
    </div>
  );
}
