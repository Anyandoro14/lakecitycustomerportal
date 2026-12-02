import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AllocatedStandRow } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";

export function AllocatedStandsPanel(props: {
  rows: AllocatedStandRow[];
  busy: boolean;
  error: string | null;
  notice: string | null;
  onReturn: (row: AllocatedStandRow, reason: string) => void;
}) {
  return (
    <section className="space-y-3" data-testid="allocated-stands">
      <div>
        <h2 className="font-display text-2xl">Allocated stands</h2>
        <p className="text-sm text-muted-foreground">
          {props.rows.length} stand{props.rows.length === 1 ? "" : "s"} allocated after a successful payment. A stand is not in this count before the payment succeeds.
        </p>
      </div>
      {props.notice && <p className="text-sm">{props.notice}</p>}
      {props.error && <p className="text-sm text-destructive">{props.error}</p>}
      {props.rows.length === 0 && <p className="text-sm text-muted-foreground">No stands are allocated.</p>}
      {props.rows.map((row) => (
        <AllocatedRow key={row.applicationId} row={row} busy={props.busy} onReturn={props.onReturn} />
      ))}
    </section>
  );
}

function AllocatedRow(props: {
  row: AllocatedStandRow;
  busy: boolean;
  onReturn: (row: AllocatedStandRow, reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <Card data-testid={`allocated-${props.row.standNumber}`}>
      <CardContent className="space-y-3 p-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-2">
          <p>Stand {props.row.standNumber}</p>
          <p>Buyer {props.row.fullName}</p>
          <p>Email {props.row.email}</p>
          <p>Phone ending {props.row.phoneLast4 || "—"}</p>
          <p>Amount {formatMoney(props.row.amountCents)}</p>
          <p>Reference {props.row.paymentReference || "—"}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`return-reason-${props.row.applicationId}`}>Reason to return to the pool</Label>
          <Input id={`return-reason-${props.row.applicationId}`} value={reason} onChange={(event) => setReason(event.target.value)} data-testid="return-reason" />
        </div>
        {localError && <p className="text-destructive">{localError}</p>}
        <Button type="button" variant="outline" disabled={props.busy} data-testid="return-to-pool" onClick={() => {
          const text = reason.trim();
          if (text.length < 3) {
            setLocalError("Enter a reason.");
            return;
          }
          setLocalError(null);
          props.onReturn(props.row, text);
        }}>Return to pool</Button>
      </CardContent>
    </Card>
  );
}
