// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RestaurantPayoutPanel } from "./restaurant-payout-panel";
import { normalizeWallet } from "@/services/payoutRequests";

const payoutCalls: Array<{ restaurantId?: string | null; page: number; limit: number }> = [];
const refetch = vi.fn();
let mode: "multi" | "single" | "error" = "multi";

const request = {
  id: "payout-1",
  amount: 100,
  currency: "EUR",
  status: "REQUESTED",
  bankDetails: { bankName: "Test Bank" },
};

vi.mock("next-intl", () => ({
  useLocale: () => "en-US",
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    if (key === "paginationPage") return `Page ${values?.page} of ${values?.total}`;
    if (key === "previous") return "Previous";
    if (key === "next") return "Next";
    if (key === "tryAgain") return "Try again";
    return key;
  },
}));
vi.mock("@/lib/currency", () => ({
  formatMoney: (value: unknown, currency: string) => `${value ?? 0} ${currency}`,
}));
vi.mock("@/hooks/usePayoutRequests", () => ({
  useRestaurantWallet: () => ({
    data: {
      currency: "EUR",
      availablePayoutBalance: 500,
      platformHeldAmount: 4059,
      serviceFeeAmount: 117.81,
      serviceFeeTaxIncluded: true,
      restaurantTransactionFeeAmount: 160.05,
      restaurantTransactionFeesTaxIncluded: false,
      totalDeductionsAmount: 277.86,
      currentNetAmount: 3781.14,
      reconciliationDifferenceAmount: 0,
      payoutCycle: "WEEKLY",
      payoutTimezone: "Europe/Berlin",
      nextPayoutAt: "2026-07-07T22:30:00.000Z",
      automaticPayout: {
        enabled: true,
        provider: "STRIPE",
        status: "READY",
        reason: null,
      },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRestaurantPayoutRequests: (
    restaurantId: string | null | undefined,
    page: number,
    limit: number,
  ) => {
    payoutCalls.push({ restaurantId, page, limit });
    return {
      data:
        mode === "error"
          ? undefined
          : {
              data: page === 1 ? [request] : [],
              meta: {
                page,
                totalPages: mode === "multi" ? 2 : 1,
              },
            },
      isLoading: false,
      isFetching: false,
      isError: mode === "error",
      refetch,
    };
  },
  useApproveRestaurantPayoutRequest: () => ({ isPending: false, mutate: vi.fn() }),
  useRejectRestaurantPayoutRequest: () => ({ isPending: false, mutate: vi.fn() }),
  useMarkRestaurantPayoutRequestPaid: () => ({ isPending: false, mutate: vi.fn() }),
}));

afterEach(cleanup);

describe("RestaurantPayoutPanel pagination", () => {
  beforeEach(() => {
    payoutCalls.length = 0;
    mode = "multi";
    refetch.mockReset();
  });

  it("renders visible controls, requests bounded pages, and recovers from an empty out-of-range page", async () => {
    render(<RestaurantPayoutPanel restaurantId="restaurant-1" />);

    expect(screen.getByRole("navigation", { name: "Page 1 of 2" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(
        payoutCalls.some(
          (call) =>
            call.restaurantId === "restaurant-1" &&
            call.page === 2 &&
            call.limit === 10,
        ),
      ).toBe(true);
    });
    await waitFor(() => {
      expect(screen.getByRole("navigation", { name: "Page 1 of 2" })).toBeTruthy();
    });
  });

  it("keeps both directions visible and disabled on one page and offers error retry", () => {
    mode = "single";
    const { rerender } = render(<RestaurantPayoutPanel restaurantId="restaurant-1" />);
    expect(screen.getByRole("navigation", { name: "Page 1 of 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);

    mode = "error";
    rerender(<RestaurantPayoutPanel restaurantId="restaurant-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("navigation", { name: "Page 1 of 1" })).toBeTruthy();
  });

  it("shows the tax-inclusive service fee without a separate VAT deduction", () => {
    render(<RestaurantPayoutPanel restaurantId="restaurant-1" />);

    expect(screen.getByText("serviceFeeIncludingVat")).toBeTruthy();
    expect(screen.getByText("117.81 EUR")).toBeTruthy();
    expect(
      screen.getByText("restaurantPaidTransactionFeesExcludingTax"),
    ).toBeTruthy();
    expect(screen.getByText("160.05 EUR")).toBeTruthy();
    expect(screen.getByText("totalDeductions")).toBeTruthy();
    expect(screen.getByText("277.86 EUR")).toBeTruthy();
    expect(screen.getByText("currentNet")).toBeTruthy();
    expect(screen.getByText("3781.14 EUR")).toBeTruthy();
    expect(screen.queryByText("vatPercentage")).toBeNull();
  });

  it("shows the API-provided automatic schedule and explains off-cycle manual payouts", () => {
    render(<RestaurantPayoutPanel restaurantId="restaurant-1" />);

    expect(screen.getByText("automaticPayoutCycle")).toBeTruthy();
    expect(screen.getByText("payoutCycle.weekly")).toBeTruthy();
    expect(screen.getByText("automaticPayoutWeekday")).toBeTruthy();
    expect(screen.getByText("Wednesday")).toBeTruthy();
    expect(screen.getByText("nextAutomaticPayoutRun")).toBeTruthy();
    expect(screen.getByText("Wednesday, July 08, 2026")).toBeTruthy();
    expect(screen.getByText("manualPayoutOffCycleHelp")).toBeTruthy();
  });
});

describe("payout schedule response contract", () => {
  it("keeps the canonical API cycle and next-run fields without browser schedule calculation", () => {
    const wallet = normalizeWallet({
      data: {
        payoutCycle: "WEEKLY",
        payoutTimezone: "Europe/Berlin",
        nextPayoutAt: "2026-07-07T22:30:00.000Z",
        automaticPayout: {
          enabled: true,
          provider: "STRIPE",
          status: "READY",
          reason: null,
        },
      },
    });

    expect(wallet.payoutCycle).toBe("WEEKLY");
    expect(wallet.payoutTimezone).toBe("Europe/Berlin");
    expect(wallet.nextPayoutAt).toBe("2026-07-07T22:30:00.000Z");
    expect(wallet.automaticPayout).toEqual({
      enabled: true,
      provider: "STRIPE",
      status: "READY",
      reason: null,
    });
  });
});
