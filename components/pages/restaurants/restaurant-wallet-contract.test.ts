import { describe, expect, it } from "vitest";

import { normalizeWallet } from "@/services/payoutRequests";

describe("restaurant wallet contract", () => {
  it("preserves the approved tax-inclusive payout formula", () => {
    const wallet = normalizeWallet({
      data: {
        wallet: {
          platformHeldAmount: "4059.00",
          serviceFeeAmount: "117.81",
          serviceFeeTaxIncluded: true,
          restaurantTransactionFeeAmount: "160.05",
          restaurantTransactionFeesTaxIncluded: true,
          payoutPeriod: {
            from: "2026-11-01T00:00:00.000Z",
            to: "2026-12-01T00:00:00.000Z",
          },
          totalDeductionsAmount: "277.86",
          currentNetAmount: "3781.14",
          reconciliationDifferenceAmount: "0",
          availablePayoutBalance: "3781.14",
          currency: "EUR",
        },
      },
    });

    expect(wallet).toMatchObject({
      platformHeldAmount: 4059,
      serviceFeeAmount: 117.81,
      serviceFeeTaxIncluded: true,
      restaurantTransactionFeeAmount: 160.05,
      restaurantTransactionFeesTaxIncluded: true,
      payoutPeriod: {
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
      totalDeductionsAmount: 277.86,
      currentNetAmount: 3781.14,
      reconciliationDifferenceAmount: 0,
      availablePayoutBalance: 3781.14,
      currency: "EUR",
    });
  });

  it("accepts the deprecated billing-period alias without changing terminology", () => {
    const wallet = normalizeWallet({
      billingPeriod: { from: "2026-10-01", to: "2026-11-01" },
    });

    expect(wallet.payoutPeriod).toEqual({
      from: "2026-10-01",
      to: "2026-11-01",
    });
  });
});
