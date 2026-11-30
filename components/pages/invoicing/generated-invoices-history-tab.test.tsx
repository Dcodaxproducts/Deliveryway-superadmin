// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GeneratedInvoicesHistoryTab } from "./generated-invoices-history-tab";

const queryCalls: Array<Record<string, unknown>> = [];
const refetch = vi.fn();
let queryState: "data" | "empty" | "error" | "loading" = "data";

const invoices = Array.from({ length: 25 }, (_, index) => ({
  id: `invoice-${index + 1}`,
  invoiceNumber: `INV-${index + 1}`,
  kind: "WEEKLY_PAYOUT",
  status: "PAID",
  currency: "EUR",
  totalAmount: 100,
}));

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: (namespace: string) =>
    (key: string, values?: Record<string, unknown>) => {
      if (key === "pageSummary") return `Page ${values?.page} · ${values?.count} documents`;
      if (key === "previous") return "Previous";
      if (key === "next") return "Next";
      if (key === "loadFailed") return "Generated invoices could not be loaded.";
      if (key === "retry") return "Try again";
      return `${namespace}.${key}`;
    },
}));

vi.mock("@/components/ui/AsyncSelect", () => ({
  default: () => <div data-testid="restaurant-filter" />,
}));
vi.mock("@/services/restaurant", () => ({ getRestaurants: vi.fn() }));
vi.mock("@/services/generatedInvoices", () => ({ getGeneratedInvoicePdf: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/hooks/useGeneratedInvoices", () => ({
  useGetGeneratedInvoices: (params: Record<string, unknown>) => {
    queryCalls.push(params);
    const cursor = params.cursor;
    return {
      data:
        queryState === "data"
          ? {
              data: cursor ? [invoices[0]] : invoices,
              meta: cursor
                ? { hasMore: false, nextCursor: null }
                : { hasMore: true, nextCursor: "cursor-2" },
            }
          : queryState === "empty"
            ? { data: [], meta: { hasMore: false, nextCursor: null } }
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

  it("renders 25-row pagination, navigates with a cursor, and resets filters to page 1", async () => {
    render(<GeneratedInvoicesHistoryTab />);

    expect(screen.getByRole("navigation", { name: "Page 1 · 25 documents" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(queryCalls.at(-1)?.cursor).toBe("cursor-2");
    });
    expect(screen.getByRole("navigation", { name: "Page 2 · 1 documents" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("localizationAudit.fromate"), {
      target: { value: "2026-11-01" },
    });
    await waitFor(() => {
      expect(queryCalls.at(-1)).toMatchObject({
        cursor: undefined,
        fromDate: "2026-11-01",
        limit: 25,
        excludeKind: "ORDER",
      });
    });
    expect(screen.getByRole("navigation", { name: "Page 1 · 25 documents" })).toBeTruthy();
  });

  it("keeps labeled disabled controls visible for empty, loading, and error recovery", () => {
    queryState = "error";
    const { rerender } = render(<GeneratedInvoicesHistoryTab />);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("navigation", { name: "Page 1 · 0 documents" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);

    queryState = "empty";
    rerender(<GeneratedInvoicesHistoryTab />);
    expect(screen.getByRole("navigation", { name: "Page 1 · 0 documents" })).toBeTruthy();

    queryState = "loading";
    rerender(<GeneratedInvoicesHistoryTab />);
    expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true);
  });
});
