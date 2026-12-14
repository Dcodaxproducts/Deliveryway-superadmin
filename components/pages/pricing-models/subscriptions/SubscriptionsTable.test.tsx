// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PackageSubscription } from "@/services/packagePlans";
import { SubscriptionsTable } from "./SubscriptionsTable";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => {
    const labels: Record<string, string> = {
      "tables.owner": "Owner",
      "tables.packagePlan": "Package plan",
      "tables.billing": "Billing",
      "tables.subscriptionDates": "Subscription dates",
      "tables.payment": "Payment",
      "subscriptions.start": "Start:",
      "subscriptions.billingCycle": "Billing cycle",
      "subscriptions.nextInvoice": "Next invoice:",
      "display.billingIntervals.monthly": "Monthly",
      "display.payoutCycles.weekly": "Weekly",
      "display.pricingModels.plan": "Plan",
      "display.paymentStatus.pending": "Pending",
      "display.status.active": "Active",
      "fields.payoutCycle": "Payout cycle",
      status: "Status",
      actions: "Actions",
    };
    return labels[key] ?? key;
  },
}));
vi.mock("@/hooks/useGlobalCurrency", () => ({
  useGlobalCurrency: () => "EUR",
}));

afterEach(cleanup);

describe("SubscriptionsTable scheduling", () => {
  it("shows the authoritative billing cycle and next invoice date", () => {
    const subscription: PackageSubscription = {
      id: "subscription-1",
      tenantId: "tenant-1",
      packagePlanId: "plan-1",
      paymentStatus: "PENDING",
      status: "ACTIVE",
      startsAt: "2027-01-31T23:30:00.000Z",
      nextBillingAt: "2027-02-27T23:30:00.000Z",
      billingCycle: "MONTHLY",
      nextInvoiceAt: "2027-02-28T23:30:00.000Z",
      packagePlan: {
        id: "plan-1",
        name: "Monthly partner",
        billingModel: "PLAN",
        billingInterval: "WEEKLY",
        planPrice: 99,
        payoutCycle: "WEEKLY",
        isActive: true,
        isDefault: false,
      },
      tenant: { id: "tenant-1", name: "Tenant One" },
    };

    render(
      <SubscriptionsTable
        subscriptions={[subscription]}
        loading={false}
        currentPage={1}
        totalPages={1}
        total={1}
        pageSize={20}
        onPageChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Billing cycle: Monthly")).toBeTruthy();
    expect(screen.getByText("Next invoice:").parentElement?.textContent).toContain(
      "Feb 28, 2027",
    );
    expect(screen.queryByText("Weekly", { selector: "p.text-xs" })).toBeNull();
  });
});
