// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import axios from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  generateManualRestaurantInvoice,
  previewManualRestaurantInvoice,
} from "@/services/manualRestaurantInvoices";
import { formatMoney } from "@/lib/currency";
import { WeeklyPayoutInvoicePanel } from "./weekly-payout-invoice-panel";

const push = vi.fn();
const invalidateQueries = vi.fn().mockResolvedValue(undefined);
const SELECT_TEST_RESTAURANT = ["Select", "test", "restaurant"].join(" ");
const UNSAFE_PROSE = ["unsafe", "prose"].join(" ");

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const labels: Record<string, string> = {
      restaurant: "Restaurant",
      selectRestaurant: "Select restaurant",
      searchRestaurant: "Search restaurant",
      periodFrom: "From",
      periodTo: "To",
      invoiceLocale: "Invoice language",
      localeGerman: "German",
      localeEnglish: "English",
      previewPayoutInvoice: "Preview invoice",
      confirmManualGeneration: "Confirm reviewed preview",
      generateRestaurantInvoice: "Generate restaurant invoice",
      "manualInvoiceError.validation": "Validation error",
      "manualInvoiceError.conflict": "Overlap conflict",
      "manualInvoiceError.permission": "Permission error",
      "manualInvoiceError.network": "Network error",
      "manualInvoiceError.unknown": "Unknown error",
      manualGenerationSuccess:
        "Generated " + String(values?.invoiceNumber ?? ""),
      viewInvoiceHistory: "View invoice history",
      ordersCount: "Orders Count",
      payoutSummary: "Payout summary",
      payoutSummaryDescription: "Server-calculated settlement values.",
      shopId: "Shop ID",
      platformCollectedAmount: "Platform-collected amount",
      grossPaidOrders: "Gross Paid Orders",
      commissionAccruedSeparately:
        "Commission accrued this payout (billed separately)",
      commissionAccruedThisMonth:
        "Commission accrued this month (billed separately)",
      serviceFeeAccruedDeductedThisMonth:
        "Service fee accrued/deducted this month",
      commissionThisMonth: "Commission this month",
      restaurantTransactionFeesTaxIncluded:
        "Restaurant-paid transaction fees (tax included)",
      restaurantTransactionFeesTaxExcluded:
        "Restaurant-paid transaction fees (tax excluded)",
      serviceFeeTaxIncluded: "Service fee deducted (tax included)",
      serviceFeeTaxExcluded: "Service fee deducted (tax excluded)",
      previousPayoutsDeducted: "Previous payouts deducted",
      totalPayoutDeductions: "Total payout deductions",
      netRestaurantPayout: "Net Restaurant Payout",
      reconciliationDifference: "Reconciliation difference",
      payoutReconciliationHelp:
        "The API-reported platform-collected amount minus API-reported total deductions equals the API-reported net restaurant payout. The settlement reconciliation difference should be zero.",
      payoutReconciliationHelpDeducted:
        "The service fee is included once in total deductions. The API-reported platform-collected amount minus API-reported total deductions equals the API-reported net restaurant payout. The settlement reconciliation difference should be zero.",
      payoutReconciliationHelpBilledSeparately:
        "The API-reported platform-collected amount minus API-reported total deductions equals the API-reported net restaurant payout. The settlement reconciliation difference should be zero. Commission is billed separately and is not deducted here.",
    };
    return labels[key] ?? key;
  },
}));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock("@/components/ui/AsyncSelect", () => ({
  default: ({
    onChange,
  }: {
    onChange: (value: {
      id: string;
      name: string;
      displayNumber: number;
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onChange({
          id: "restaurant-internal-cuid",
          name: "Bäckerei Berlin",
          displayNumber: 128,
        })
      }
    >
      {SELECT_TEST_RESTAURANT}
    </button>
  ),
}));
vi.mock("@/services/restaurant", () => ({ getRestaurants: vi.fn() }));
vi.mock("@/hooks/useGlobalCurrency", () => ({
  useGlobalCurrency: () => "EUR",
}));
vi.mock("@/hooks/usePackagePlans", () => ({
  useDownloadWeeklyPayoutInvoicePdf: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useSendWeeklyPayoutInvoiceEmail: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));
vi.mock("@/services/manualRestaurantInvoices", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/services/manualRestaurantInvoices")
    >();
  return {
    ...actual,
    previewManualRestaurantInvoice: vi.fn(),
    generateManualRestaurantInvoice: vi.fn(),
  };
});

const preview = {
  data: {
    invoiceNumber: "PREVIEW-1",
    period: {
      from: "2026-11-01T00:00:00.000Z",
      to: "2026-12-01T00:00:00.000Z",
    },
    totals: {},
    restaurant: {},
  },
};

const generated = {
  data: {
    id: "invoice-1",
    invoiceNumber: "INV-1",
    status: "SENT" as const,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
};

let queryClient: QueryClient;

const renderPanel = () => {
  queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  queryClient.invalidateQueries = invalidateQueries;
  return render(
    <QueryClientProvider client={queryClient}>
      <WeeklyPayoutInvoicePanel />
    </QueryClientProvider>,
  );
};

const selectRestaurantAndPreview = async (locale: "de" | "en" = "de") => {
  fireEvent.click(screen.getByRole("button", { name: SELECT_TEST_RESTAURANT }));
  if (locale === "en") {
    fireEvent.change(screen.getByLabelText("Invoice language"), {
      target: { value: "en" },
    });
  }
  fireEvent.click(screen.getByRole("button", { name: "Preview invoice" }));
  await screen.findByText("Confirm reviewed preview");
};

const confirmAndGenerate = () => {
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Confirm reviewed preview" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Generate restaurant invoice" }),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  invalidateQueries.mockResolvedValue(undefined);
  vi.mocked(previewManualRestaurantInvoice).mockResolvedValue(preview as never);
  vi.mocked(generateManualRestaurantInvoice).mockResolvedValue(generated);
});
afterEach(cleanup);

describe("WeeklyPayoutInvoicePanel manual generation", () => {
  it("keeps generated history reachable from the workflow", () => {
    renderPanel();
    expect(
      screen
        .getByRole("link", { name: "View invoice history" })
        .getAttribute("href"),
    ).toBe("/invoicing/generated-history");
  });

  it("previews non-mutating invoice data with the selected locale", async () => {
    renderPanel();
    await selectRestaurantAndPreview("en");
    expect(previewManualRestaurantInvoice).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurantId: "restaurant-internal-cuid",
        locale: "en",
      }),
      expect.anything(),
    );
  });

  it.each([
    {
      grossAmount: 23.7,
      commissionAmount: 0.22,
      transactionFeeAmount: 0.95,
      netAmount: 22.75,
    },
    {
      grossAmount: 49.7,
      commissionAmount: 6.16,
      transactionFeeAmount: 1.99,
      netAmount: 47.71,
    },
  ])(
    "visibly reconciles American Corner $grossAmount to $netAmount",
    async ({
      grossAmount,
      commissionAmount,
      transactionFeeAmount,
      netAmount,
    }) => {
      vi.mocked(previewManualRestaurantInvoice).mockResolvedValue({
        data: {
          invoiceNumber: "PREVIEW-AMERICAN-CORNER",
          totals: {
            ordersCount: 1,
            grossAmount,
            platformCollectedAmount: grossAmount,
            platformCommissionAmount: commissionAmount,
            platformCommissionDeductedAmount: 0,
            platformCommissionTreatment: "BILLED_SEPARATELY_NOT_DEDUCTED",
            restaurantTransactionFeeAmount: transactionFeeAmount,
            restaurantTransactionFeesTaxIncluded: true,
            serviceFeeAmount: 999,
            serviceFeeDeductedAmount: 0,
            serviceFeeTaxIncluded: true,
            previousPayoutAmount: 0,
            totalDeductionsAmount: transactionFeeAmount,
            restaurantPayoutAmount: netAmount,
            reconciliationDifferenceAmount: 0,
            currency: "EUR",
          },
          lineItems: [
            {
              orderId: "american-corner-order",
              grossAmount,
              transactionFeeAmount,
              totalDeductionsAmount: transactionFeeAmount,
              restaurantPayoutAmount: netAmount,
            },
          ],
          monthlyBilling: {
            months: [
              {
                month: "2026-11",
                commissionDeductedThisMonth: commissionAmount,
                commissionCapRemaining: 0,
                monthlyFeeDeductedThisMonth: 0,
                monthlyFeeOutstandingAmount: 0,
              },
            ],
          },
        },
      });

      renderPanel();
      await selectRestaurantAndPreview();

      expect(
        screen.getByText("Commission accrued this payout (billed separately)"),
      ).toBeTruthy();
      expect(
        screen.getByText("Commission accrued this month (billed separately)"),
      ).toBeTruthy();
      expect(
        screen.queryByText("Service fee accrued/deducted this month"),
      ).toBeNull();
      expect(
        screen.getAllByText("Restaurant-paid transaction fees (tax included)"),
      ).toHaveLength(1);
      expect(
        screen.getByText(
          "The API-reported platform-collected amount minus API-reported total deductions equals the API-reported net restaurant payout. The settlement reconciliation difference should be zero. Commission is billed separately and is not deducted here.",
        ),
      ).toBeTruthy();
      expect(screen.getAllByText(formatMoney(grossAmount))).not.toHaveLength(0);
      expect(
        screen.getAllByText(formatMoney(commissionAmount)),
      ).not.toHaveLength(0);
      expect(
        screen.getAllByText(formatMoney(transactionFeeAmount)),
      ).not.toHaveLength(0);
      expect(screen.getAllByText(formatMoney(netAmount))).not.toHaveLength(0);
      expect(screen.getAllByText("€0.00")).not.toHaveLength(0);
      expect(screen.queryByText("€999.00")).toBeNull();
      expect(screen.getByText("Shop ID #128")).toBeTruthy();
      expect(screen.queryByText("restaurant-internal-cuid")).toBeNull();
      expect(screen.queryByText("american-corner-order")).toBeNull();
      expect(screen.queryByText("Order ID")).toBeNull();
    },
  );

  it("shows deducted commission once as the canonical service-fee deduction", async () => {
    vi.mocked(previewManualRestaurantInvoice).mockResolvedValue({
      data: {
        invoiceNumber: "PREVIEW-DEDUCTED-SERVICE-FEE",
        totals: {
          ordersCount: 3,
          grossAmount: 91.8,
          platformCollectedAmount: 91.8,
          platformCommissionAmount: 15.47,
          platformCommissionDeductedAmount: 15.47,
          platformCommissionTreatment: "DEDUCTED_AS_SERVICE_FEE",
          restaurantTransactionFeeAmount: 3.68,
          restaurantTransactionFeesTaxIncluded: true,
          serviceFeeAmount: 999,
          serviceFeeDeductedAmount: 15.47,
          serviceFeeTaxIncluded: true,
          previousPayoutAmount: 0,
          totalDeductionsAmount: 19.15,
          restaurantPayoutAmount: 72.65,
          reconciliationDifferenceAmount: 0,
          currency: "EUR",
        },
        monthlyBilling: {
          months: [
            {
              month: "2026-11",
              commissionDeductedThisMonth: 12.34,
              commissionCapRemaining: 0,
              monthlyFeeDeductedThisMonth: 0,
              monthlyFeeOutstandingAmount: 0,
            },
          ],
        },
      },
    });

    renderPanel();
    await selectRestaurantAndPreview();

    expect(screen.getByText("Platform-collected amount")).toBeTruthy();
    expect(
      screen.getByText("Restaurant-paid transaction fees (tax included)"),
    ).toBeTruthy();
    expect(
      screen.getByText("Service fee deducted (tax included)"),
    ).toBeTruthy();
    expect(
      screen.getByText("Service fee accrued/deducted this month"),
    ).toBeTruthy();
    expect(screen.getByText("Total payout deductions")).toBeTruthy();
    expect(screen.getByText("Net Restaurant Payout")).toBeTruthy();
    expect(screen.getByText("Reconciliation difference")).toBeTruthy();
    expect(screen.getAllByText(formatMoney(91.8))).toHaveLength(1);
    expect(screen.getAllByText(formatMoney(3.68))).toHaveLength(1);
    expect(screen.getAllByText(formatMoney(15.47))).toHaveLength(1);
    expect(screen.getAllByText(formatMoney(19.15))).toHaveLength(1);
    expect(screen.getAllByText(formatMoney(72.65))).toHaveLength(1);
    expect(screen.getAllByText(formatMoney(0))).not.toHaveLength(0);
    expect(screen.queryByText(/billed separately/i)).toBeNull();
    expect(
      screen.getByText(
        "The service fee is included once in total deductions. The API-reported platform-collected amount minus API-reported total deductions equals the API-reported net restaurant payout. The settlement reconciliation difference should be zero.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("€999.00")).toBeNull();
    expect(screen.getByText("Shop ID #128")).toBeTruthy();
    expect(screen.queryByText("restaurant-internal-cuid")).toBeNull();
    expect(screen.queryByText("Order ID")).toBeNull();
  });

  it("generates once, invalidates history, and navigates after success", async () => {
    let resolveGeneration: (value: typeof generated) => void = () => undefined;
    vi.mocked(generateManualRestaurantInvoice).mockReturnValue(
      new Promise((resolve) => {
        resolveGeneration = resolve;
      }),
    );
    renderPanel();
    await selectRestaurantAndPreview();
    confirmAndGenerate();
    await waitFor(() =>
      expect(generateManualRestaurantInvoice).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Generate restaurant invoice" }),
    );
    expect(generateManualRestaurantInvoice).toHaveBeenCalledTimes(1);
    resolveGeneration(generated);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/invoicing/generated-history"),
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["generated-invoices", "list"],
    });
  });

  it("retries a network failure with the identical idempotency key", async () => {
    vi.mocked(generateManualRestaurantInvoice)
      .mockRejectedValueOnce(new axios.AxiosError("offline"))
      .mockResolvedValueOnce(generated);
    renderPanel();
    await selectRestaurantAndPreview();
    confirmAndGenerate();
    await screen.findByRole("alert");
    expect(screen.getByText("Network error")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Generate restaurant invoice" }),
    );
    await waitFor(() =>
      expect(generateManualRestaurantInvoice).toHaveBeenCalledTimes(2),
    );
    const first = vi.mocked(generateManualRestaurantInvoice).mock.calls[0][0];
    const second = vi.mocked(generateManualRestaurantInvoice).mock.calls[1][0];
    expect(second.idempotencyKey).toBe(first.idempotencyKey);
  });

  it.each([
    [409, "Overlap conflict"],
    [403, "Permission error"],
  ] as const)(
    "shows a localized HTTP %s generation error",
    async (status, message) => {
      vi.mocked(generateManualRestaurantInvoice).mockRejectedValue(
        new axios.AxiosError(
          UNSAFE_PROSE,
          "ERR_BAD_RESPONSE",
          undefined,
          undefined,
          {
            status,
            statusText: "Error",
            headers: {},
            config: { headers: {} as never },
            data: { message: UNSAFE_PROSE },
          },
        ),
      );
      renderPanel();
      await selectRestaurantAndPreview();
      confirmAndGenerate();
      expect(await screen.findByText(message)).toBeTruthy();
      expect(screen.queryByText(UNSAFE_PROSE)).toBeNull();
    },
  );

  it.each([
    ["2026-08-01", "2026-12-31", "2027-01-01T00:00:00.000Z"],
    ["2026-12-01", "2026-12-31", "2027-01-01T00:00:00.000Z"],
    ["2026-12-31", "2026-12-31", "2027-01-01T00:00:00.000Z"],
    ["2024-02-29", "2024-02-29", "2024-03-01T00:00:00.000Z"],
  ])(
    "previews the calendar range %s through %s as canonical API instants",
    async (from, to, expectedExclusiveTo) => {
      renderPanel();
      fireEvent.click(
        screen.getByRole("button", { name: SELECT_TEST_RESTAURANT }),
      );
      fireEvent.change(screen.getByLabelText("From"), {
        target: { value: from },
      });
      fireEvent.change(screen.getByLabelText("To"), {
        target: { value: to },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Preview invoice" }),
      );

      await waitFor(() =>
        expect(previewManualRestaurantInvoice).toHaveBeenCalledWith(
          expect.objectContaining({
            fromDate: `${from}T00:00:00.000Z`,
            toDate: expectedExclusiveTo,
          }),
          expect.anything(),
        ),
      );
      expect(screen.queryByText("Validation error")).toBeNull();
    },
  );
  it("validates an inverted period without calling preview", async () => {
    renderPanel();
    fireEvent.click(
      screen.getByRole("button", { name: SELECT_TEST_RESTAURANT }),
    );
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-12-02" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview invoice" }));
    expect(await screen.findByText("Validation error")).toBeTruthy();
    expect(previewManualRestaurantInvoice).not.toHaveBeenCalled();
  });
});
