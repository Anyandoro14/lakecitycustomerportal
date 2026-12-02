import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ZikimallConfirmPanel } from "@/components/stand-sales/ZikimallConfirmPanel";

const row = {
  applicationId: "app-1",
  standNumber: "0000",
  fullName: "Preview buyer",
  expiresAt: "2026-12-03T17:52:00.000Z",
};

describe("staff ZikiMall confirm", () => {
  it("shows the hold and confirms only a matching amount and reference", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <ZikimallConfirmPanel
        rows={[row]}
        dueNowCents={225000}
        busy={false}
        error={null}
        notice={null}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByTestId("zikimall-confirm")).toHaveTextContent("held until 3 Dec 2026, 19:52 CAT, pending payment confirmation");
    expect(screen.getByTestId("zikimall-confirm").textContent).not.toMatch(/\breserved\b|@|\\+\\d{6,}/);
    await user.click(screen.getByTestId("zikimall-confirm-button"));
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByTestId("zikimall-reference"), "ZM-0000-8841");
    await user.type(screen.getByTestId("zikimall-confirm-amount"), "100.00");
    await user.click(screen.getByTestId("zikimall-confirm-button"));
    expect(onConfirm).not.toHaveBeenCalled();

    await user.clear(screen.getByTestId("zikimall-confirm-amount"));
    await user.type(screen.getByTestId("zikimall-confirm-amount"), "2250.00");
    await user.click(screen.getByTestId("zikimall-confirm-button"));
    expect(onConfirm).toHaveBeenCalledWith(row, "ZM-0000-8841", 225000);
  });
});
