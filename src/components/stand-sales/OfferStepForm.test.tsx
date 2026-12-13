import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { OfferStepForm } from "./OfferStepForm";
import type { OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { ID_FILE_MAX_BYTES } from "@/lib/stand-sales/id-file";
import { emptyAddress, emptyPerson } from "@/lib/stand-sales/wizard-draft";

function Harness(props: { onSubmit: (payload: unknown) => void }) {
  const [value, setValue] = useState<OfferStepValue>({
    purchaserName: "Tariro Moyo",
    peopleCount: 1,
    people: [emptyPerson("Tariro Moyo"), emptyPerson()],
    address: { ...emptyAddress(), line1: "1 Lake Road", city: "Harare" },
    terms: { legalFee: true, conditions: true, dataProtection: true },
    sourceOfFunds: "Salary and savings",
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

  it("shows the saved format under every person's ID field and refuses a spaced ID", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    await user.click(screen.getByRole("radio", { name: "2" }));
    const zimbabwe = "Format: 63-123456-A-12 (use dashes, capital letter, no spaces).";
    expect(screen.getByTestId("personIdNumber_1-help")).toHaveTextContent(zimbabwe);
    expect(screen.getByTestId("personIdNumber_2-help")).toHaveTextContent(zimbabwe);
    const ids = screen.getAllByLabelText("ID or passport number");
    expect(ids[0]).toHaveAccessibleDescription(zimbabwe);
    await user.selectOptions(screen.getAllByLabelText("Document")[1], "passport");
    expect(screen.getByTestId("personIdNumber_2-help")).toHaveTextContent("Passport format: capital letters and digits only, no spaces or dashes, e.g. AB123456.");
    await user.type(ids[0], "63 123456 A 12");
    expect(ids[0]).toHaveValue("63 123456 A 12");
    expect(screen.getByText("Enter your Zimbabwe national ID in this format: 63-123456-A-12 (digits, capital letter, dashes, no spaces).")).toBeInTheDocument();
    await user.type(ids[1], "AB 123456");
    expect(screen.getByText("Enter your passport number in capital letters and digits only, with no spaces or dashes, up to 9 characters, e.g. AB123456.")).toBeInTheDocument();
    expect(screen.getByTestId("continue-to-payment")).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  }, 20000);

  it("shows the styled upload, then one file error, then the chosen file", async () => {
    const user = userEvent.setup();
    render(<Harness onSubmit={vi.fn()} />);
    const input = screen.getByTestId("person-id-file-1");
    expect(input).toHaveClass("lc-file-native");
    expect(screen.getByText("Upload a photo of the ID or passport")).toBeInTheDocument();
    expect(screen.getByText("JPEG, PNG, HEIC, HEIF or PDF, under 250 MB.")).toBeInTheDocument();
    expect(screen.getByText("Add a photo of the ID or passport for person 1.")).toBeInTheDocument();

    const tooBig = new File(["x"], "AN PASSPORT.jpg", { type: "image/jpeg" });
    Object.defineProperty(tooBig, "size", { value: ID_FILE_MAX_BYTES + 1 });
    await user.upload(input, tooBig);
    expect(screen.getByRole("alert")).toHaveTextContent("That file is too large. Use a photo or PDF under 250 MB.");
    expect(screen.queryByText("Add a photo of the ID or passport for person 1.")).not.toBeInTheDocument();

    const photo = new File(["id"], "AN PASSPORT.jpg", { type: "image/jpeg" });
    await user.upload(input, photo);
    expect(screen.getByText("AN PASSPORT.jpg")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByText("AN PASSPORT.jpg")).not.toBeInTheDocument();
    expect(screen.getByText("Add a photo of the ID or passport for person 1.")).toBeInTheDocument();
  });
});
