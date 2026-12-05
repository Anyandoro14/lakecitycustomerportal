import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { OfferStepForm } from "./OfferStepForm";
import type { OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { emptyAddress, emptyPerson } from "@/lib/stand-sales/wizard-draft";

function Harness(props: { onSubmit: (payload: unknown) => void }) {
  const [value, setValue] = useState<OfferStepValue>({
    purchaserName: "Tariro Moyo",
    peopleCount: 1,
    people: [emptyPerson("Tariro Moyo"), emptyPerson()],
    address: { ...emptyAddress(), line1: "1 Lake Road", city: "Harare" },
    accepted: true,
    signature: "Tariro Moyo",
  });
  return (
    <OfferStepForm
      value={value}
      onChange={setValue}
      onSubmit={props.onSubmit}
      onBack={() => undefined}
      onPickFile={(index, file) => {
        const people = value.people.slice();
        people[index] = { ...people[index], idDocument: { storagePath: `app/person-${index + 1}/${file.name}`, fileName: file.name, contentType: file.type, byteSize: file.size } };
        setValue({ ...value, people });
      }}
    />
  );
}

describe("offer step people", () => {
  it("offers only 1 to 4 people and drops a hidden person's photo", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.queryByRole("radio", { name: "5" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "2" }));
    const file = new File(["id"], "second.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByTestId("person-id-file-2"), file);
    await user.click(screen.getByRole("radio", { name: "1" }));
    const first = new File(["id"], "first.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByTestId("person-id-file-1"), first);
    await user.type(screen.getByLabelText("ID or passport number"), "63-123456-A-12");
    await user.type(screen.getByLabelText("Next of kin"), "Rudo Moyo");
    await user.click(screen.getByTestId("continue-to-payment"));
    expect(onSubmit).toHaveBeenCalled();
    const payload = onSubmit.mock.calls[0][0] as { people: Array<{ idDocument: { fileName: string } | null }> };
    expect(payload.people).toHaveLength(1);
    expect(payload.people[0].idDocument?.fileName).toBe("first.jpg");
    expect(document.body.innerHTML).not.toMatch(/type="password"/);
    expect(document.body.innerHTML).not.toMatch(/id="[^"]*pass/i);
  }, 20000);
});
