// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SubscriptionsTable } from "./SubscriptionsTable";

vi.mock("next-intl", () => ({
  useLocale: () => "en-US",
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/hooks/useGlobalCurrency", () => ({
  useGlobalCurrency: () => "EUR",
}));

vi.mock("@/lib/currency", () => ({
  formatMoney: (value: unknown, currency: string) => `${value} ${currency}`,
}));

afterEach(cleanup);

describe("SubscriptionsTable billing schedule", () => {
  it("shows the canonical cycle, billing anchor, next invoice, and monthly clamping guidance", () => {
    render(
      <SubscriptionsTable
        subscriptions={[
          {
            id: "subscription-1",
            restaurantId: "restaurant-1",
            packagePlanId: "plan-1",
            paymentStatus: "PAID",
            status: "ACTIVE",
            startsAt: "2026-01-31T12:00:00.000Z",
            billingCycle: "MONTHLY",
            nextInvoiceAt: "2026-02-28T12:00:00.000Z",
            nextBillingAt: "2027-01-31T12:00:00.000Z",
            packagePlan: {
              id: "plan-1",
              name: "Monthly plan",
              billingModel: "PLAN",
              billingInterval: "YEARLY",
              planPrice: 49,
              payoutCycle: "WEEKLY",
              isActive: true,
              isDefault: false,
            },
            restaurant: { id: "restaurant-1", name: "Test Restaurant" },
          },
        ]}
        loading={false}
        currentPage={1}
        totalPages={1}
        total={1}
        pageSize={10}
        onPageChange={vi.fn()}
      />,
    );

    expect(screen.getByText("subscriptions.billingCycle")).toBeTruthy();
    expect(screen.getByText("display.billingIntervals.monthly")).toBeTruthy();
    expect(screen.getByText("subscriptions.billingAnchor")).toBeTruthy();
    expect(screen.getByText("Jan 31, 2026")).toBeTruthy();
    expect(screen.getByText("subscriptions.nextInvoice")).toBeTruthy();
    expect(screen.getByText("Feb 28, 2026")).toBeTruthy();
    expect(screen.getByText("subscriptions.monthlyCalendarHelp")).toBeTruthy();
  });
});
