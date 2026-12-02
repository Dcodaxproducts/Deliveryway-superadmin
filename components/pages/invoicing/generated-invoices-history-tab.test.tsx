// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GeneratedInvoicesHistoryTab } from "./generated-invoices-history-tab";

const queryCalls: Array<Record<string, unknown>> = [];
const refetch = vi.fn();
let queryState: "data" | "empty" | "error" | "loading" = "data";

const invoices = Array.from({ length: 15 }, (_, index) => ({
  id: `invoice-${index + 1}`,
  invoiceNumber: `INV-${index + 1}`,
  kind: "WEEKLY_PAYOUT",
  status: "PAID",
  currency: "EUR",
  totalAmount: 100,
}));

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations:
    (namespace: string) => (key: string, values?: Record<string, unknown>) => {
      if (key === "pageSummary")
        return `Page ${values?.page} of ${values?.totalPages} · ${values?.total} documents`;
      if (key === "previous") return "Previous";
      if (key === "next") return "Next";
      if (key === "loadFailed")
        return "Generated invoices could not be loaded.";
      if (key === "retry") return "Try again";
      return `${namespace}.${key}`;
    },
}));

vi.mock("@/components/ui/AsyncSelect", () => ({
  default: () => <div data-testid="restaurant-filter" />,
}));
vi.mock("@/services/restaurant", () => ({ getRestaurants: vi.fn() }));
vi.mock("@/services/generatedInvoices", () => ({
  getGeneratedInvoicePdf: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/hooks/useGeneratedInvoices", () => ({
  useGetGeneratedInvoices: (params: Record<string, unknown>) => {
    queryCalls.push(params);
    const page = Number(params.page);
    return {
      data:
        queryState === "data"
          ? {
              data: page === 3 ? invoices.slice(0, 14) : invoices,
              meta: {
                page,
                total: 44,
                totalPages: 3,
                hasMore: page < 3,
                hasNextPage: page < 3,
                hasPreviousPage: page > 1,
                limit: 15,
              },
            }
          : queryState === "empty"
            ? {
                data: [],
                meta: { page: 1, total: 0, totalPages: 0, hasMore: false },
              }
            : undefined,
      isLoading: queryState === "loading",
      isFetching: false,
      isError: queryState === "error",
      refetch,
    };
  },
  useCancelGeneratedInvoice: () => ({ isPending: false, mutate: vi.fn() }),
  useRecreateGeneratedInvoice: () => ({ isPending: false, mutate: vi.fn() }),
  useResendGeneratedInvoice: () => ({ isPending: false, mutate: vi.fn() }),
}));

afterEach(cleanup);

describe("GeneratedInvoicesHistoryTab pagination", () => {
  beforeEach(() => {
    queryCalls.length = 0;
    queryState = "data";
    refetch.mockReset();
  });

  it("renders 15/15/14 pages for 44 documents and resets filters to page 1", async () => {
    render(<GeneratedInvoicesHistoryTab />);

    expect(
      screen.getByRole("navigation", { name: "Page 1 of 3 · 44 documents" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(queryCalls.at(-1)?.page).toBe(2);
    });
    expect(
      screen.getByRole("navigation", { name: "Page 2 of 3 · 44 documents" }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(queryCalls.at(-1)?.page).toBe(3);
    });
    expect(
      screen.getByRole("navigation", { name: "Page 3 of 3 · 44 documents" }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("localizationAudit.fromate"), {
      target: { value: "2026-11-01" },
    });
    await waitFor(() => {
      expect(queryCalls.at(-1)).toMatchObject({
        page: 1,
        fromDate: "2026-11-01",
        limit: 15,
        excludeKind: "ORDER",
      });
    });
    expect(
      screen.getByRole("navigation", { name: "Page 1 of 3 · 44 documents" }),
    ).toBeTruthy();
  });

  it("keeps labeled disabled controls visible for empty, loading, and error recovery", () => {
    queryState = "error";
    const { rerender } = render(<GeneratedInvoicesHistoryTab />);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("navigation", { name: "Page 1 of 1 · 0 documents" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Next" }).hasAttribute("disabled"),
    ).toBe(true);

    queryState = "empty";
    rerender(<GeneratedInvoicesHistoryTab />);
    expect(
      screen.getByRole("navigation", { name: "Page 1 of 1 · 0 documents" }),
    ).toBeTruthy();

    queryState = "loading";
    rerender(<GeneratedInvoicesHistoryTab />);
    expect(
      screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "Next" }).hasAttribute("disabled"),
    ).toBe(true);
  });
});
