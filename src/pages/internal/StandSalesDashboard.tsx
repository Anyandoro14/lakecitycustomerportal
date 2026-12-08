import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import InternalNav from "@/components/InternalNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { standSalesApi, type PendingSaleRow, type StaffPaymentMethod } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { format, parseISO } from "date-fns";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface QueueRow {
  reference: string;
  standNumber: string;
  status: string;
  cardStatus: number | null;
  createdAt: string;
  held: boolean;
  canDismiss: boolean;
}

const METHOD_LABELS: Record<StaffPaymentMethod, string> = { ecocash: "EcoCash", bank_deposit: "Bank deposit", zikimall: "ZikiMall" };
const CONFIRMERS_ONLY = "Only payment confirmers can confirm";

function day(value: string | null) {
  if (!value) return "";
  try {
    return format(parseISO(value), "d MMM yyyy");
  } catch {
    return "";
  }
}

function PendingConfirmations({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<PendingSaleRow[] | null>(null);
  const [canConfirm, setCanConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [active, setActive] = useState<{ row: PendingSaleRow; mode: "confirm" | "reject" } | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<StaffPaymentMethod | "">("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const res = await standSalesApi.staffPending();
      setRows(res.rows ?? []);
      setCanConfirm(Boolean(res.canConfirm));
      setError(null);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load payments awaiting confirmation.");
    }
  }

  useEffect(() => { void load(); }, []);

  function open(row: PendingSaleRow, mode: "confirm" | "reject") {
    setActive({ row, mode });
    setAmount("");
    setMethod(row.method ?? "");
    setReference("");
    setNote("");
    setNotice(null);
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!active || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (active.mode === "confirm") {
        if (!method) throw new Error("Choose how the payment was made.");
        const res = await standSalesApi.staffConfirm({ applicationId: active.row.applicationId, amount, method, reference });
        if (res.result === "confirmed") setNotice(`Stand ${res.standNumber} is confirmed as paid. The buyer's welcome page and agreement are unlocked.`);
        else if (res.result === "already_confirmed") setNotice(`Stand ${res.standNumber} was already confirmed. Nothing was changed.`);
        else if (res.result === "mismatch") throw new Error(`That is not the amount due (${formatMoney(res.amountDueCents ?? active.row.amountDueCents)}). Nothing was confirmed.`);
        else throw new Error("This sale could not be marked paid. Nothing was confirmed.");
      } else {
        const res = await standSalesApi.staffReject({ applicationId: active.row.applicationId, note });
        setNotice(res.result === "rejected" ? `Stand ${res.standNumber} stays pending. Your note is saved.` : `Stand ${res.standNumber} was already confirmed.`);
      }
      setActive(null);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="pending-confirmation-heading" data-testid="pending-confirmations">
      <div>
        <h2 id="pending-confirmation-heading" className="font-display text-2xl">Payments awaiting confirmation</h2>
        <p className="text-sm text-muted-foreground">
          EcoCash, bank deposit and ZikiMall payments. Confirm only after you have seen the money. Confirming unlocks the buyer's welcome page and agreement and sends them the payment thank-you email.
        </p>
        {rows !== null && !canConfirm && <p className="mt-1 text-sm text-muted-foreground" data-testid="confirmers-only">{CONFIRMERS_ONLY}.</p>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive" data-testid="pending-error">{error}</p>}
      {notice && <p role="status" className="text-sm" data-testid="pending-notice">{notice}</p>}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Stand</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead>Amount due</TableHead>
                <TableHead>Proof of payment</TableHead>
                <TableHead>Staff note</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows === null && <TableRow><TableCell colSpan={6}>Loading…</TableCell></TableRow>}
              {rows !== null && rows.length === 0 && <TableRow><TableCell colSpan={6}>No payments are waiting for confirmation.</TableCell></TableRow>}
              {(rows ?? []).map((row) => (
                <TableRow key={row.applicationId} data-testid={`pending-row-${row.standNumber}`}>
                  <TableCell>{row.standNumber}</TableCell>
                  <TableCell>{row.fullName}</TableCell>
                  <TableCell>{formatMoney(row.amountDueCents)}</TableCell>
                  <TableCell>{row.proofSentAt ? `Buyer says sent ${day(row.proofSentAt)}${row.method ? ` · ${METHOD_LABELS[row.method]}` : ""}` : "Not reported by the buyer"}</TableCell>
                  <TableCell>{row.rejectedNote ? `Not received (${[row.rejectedBy, day(row.rejectedAt)].filter(Boolean).join(", ")}): ${row.rejectedNote}` : "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button size="sm" disabled={!canConfirm} title={canConfirm ? undefined : CONFIRMERS_ONLY} onClick={() => open(row, "confirm")}>Confirm payment</Button>
                      <Button size="sm" variant="outline" disabled={!canConfirm} title={canConfirm ? undefined : CONFIRMERS_ONLY} onClick={() => open(row, "reject")}>Reject / not received</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {active && (
        <Card>
          <CardContent className="p-6">
            <form className="space-y-4" onSubmit={(event) => void submit(event)} data-testid={`${active.mode}-form`}>
              <h3 className="font-display text-xl">
                {active.mode === "confirm" ? "Confirm payment" : "Reject / not received"}: stand {active.row.standNumber}, {active.row.fullName}
              </h3>
              {active.mode === "confirm" ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="confirm-amount">Amount received (USD)</Label>
                    <Input id="confirm-amount" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} />
                    <p className="text-xs text-muted-foreground">Must equal the amount due, {formatMoney(active.row.amountDueCents)}.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-method">Method</Label>
                    <select
                      id="confirm-method"
                      required
                      value={method}
                      onChange={(event) => setMethod(event.target.value as StaffPaymentMethod | "")}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="">Choose…</option>
                      {(Object.keys(METHOD_LABELS) as StaffPaymentMethod[]).map((key) => <option key={key} value={key}>{METHOD_LABELS[key]}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-reference">Reference</Label>
                    <Input id="confirm-reference" required value={reference} onChange={(event) => setReference(event.target.value)} />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="reject-note">Note for staff</Label>
                  <Textarea id="reject-note" required value={note} onChange={(event) => setNote(event.target.value)} />
                  <p className="text-xs text-muted-foreground">The sale stays pending. The buyer does not see this note.</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>{busy ? "Saving…" : active.mode === "confirm" ? "Confirm payment" : "Save note"}</Button>
                <Button type="button" variant="outline" onClick={() => setActive(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </section>
  );
}

export default function StandSalesDashboard() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<QueueRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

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
    })();
  }, [navigate]);

  async function dismiss(reference: string) {
    setError(null);
    try {
      await standSalesApi.staffDismiss(reference);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not dismiss that attempt.");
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
        <PendingConfirmations onChanged={() => void load()} />
        <h2 className="font-display text-2xl">Card payments needing attention</h2>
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
      </main>
    </div>
  );
}
