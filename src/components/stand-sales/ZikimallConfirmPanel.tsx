import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/stand-sales/money";
import { formatZikimallHoldUntil, parseUsdToCents, zikimallReferenceProblem } from "../../../supabase/functions/_shared/zikimall-hold.ts";

export interface ZikimallHoldRow {
  applicationId: string;
  standNumber: string;
  fullName: string;
  expiresAt: string;
}

export function ZikimallConfirmPanel(props: {
  rows: ZikimallHoldRow[];
  dueNowCents: number;
  busy: boolean;
  error: string | null;
  notice: string | null;
  onConfirm: (row: ZikimallHoldRow, reference: string, amountCents: number) => void;
}) {
  return (
    <section className="space-y-3" data-testid="zikimall-confirm">
      <div>
        <h2 className="font-display text-2xl">ZikiMall payments to confirm</h2>
        <p className="text-sm text-muted-foreground">
          Match the payment, then confirm it. The stand stays held until you confirm.
        </p>
      </div>
      {props.notice && <p className="text-sm">{props.notice}</p>}
      {props.error && <p className="text-sm text-destructive">{props.error}</p>}
      {props.rows.length === 0 && <p className="text-sm text-muted-foreground">No ZikiMall holds are waiting for confirmation.</p>}
      {props.rows.map((row) => (
        <ZikimallConfirmRow key={row.applicationId} row={row} dueNowCents={props.dueNowCents} busy={props.busy} onConfirm={props.onConfirm} />
      ))}
    </section>
  );
}

function ZikimallConfirmRow(props: {
  row: ZikimallHoldRow;
  dueNowCents: number;
  busy: boolean;
  onConfirm: (row: ZikimallHoldRow, reference: string, amountCents: number) => void;
}) {
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function submit() {
    if (zikimallReferenceProblem(reference)) {
      setLocalError("Enter the ZikiMall reference from the payment.");
      return;
    }
    const cents = parseUsdToCents(amount);
    if (cents == null || cents !== props.dueNowCents) {
      setLocalError("The amount does not match the amount due now.");
      return;
    }
    setLocalError(null);
    props.onConfirm(props.row, reference.trim(), cents);
  }

  return (
    <Card data-testid={`zikimall-confirm-${props.row.standNumber}`}>
      <CardContent className="space-y-4 p-4">
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <p><span className="text-muted-foreground">Stand </span>{props.row.standNumber}</p>
          <p><span className="text-muted-foreground">Buyer </span>{props.row.fullName}</p>
          <p>{formatZikimallHoldUntil(props.row.expiresAt)}</p>
        </div>
        <p className="text-sm">Amount due now {formatMoney(props.dueNowCents)}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`zikimall-ref-${props.row.applicationId}`}>ZikiMall reference</Label>
            <Input
              id={`zikimall-ref-${props.row.applicationId}`}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              autoComplete="off"
              data-testid="zikimall-reference"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`zikimall-amount-${props.row.applicationId}`}>Amount on the ZikiMall payment</Label>
            <Input
              id={`zikimall-amount-${props.row.applicationId}`}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              autoComplete="off"
              data-testid="zikimall-confirm-amount"
            />
          </div>
        </div>
        {localError && <p className="text-sm text-destructive">{localError}</p>}
        <Button type="button" onClick={submit} disabled={props.busy} data-testid="zikimall-confirm-button">
          Confirm matched payment
        </Button>
      </CardContent>
    </Card>
  );
}
