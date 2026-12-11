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
          restaurantTransactionFeesTaxIncluded: false,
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
      restaurantTransactionFeesTaxIncluded: false,
      totalDeductionsAmount: 277.86,
      currentNetAmount: 3781.14,
      reconciliationDifferenceAmount: 0,
      availablePayoutBalance: 3781.14,
      currency: "EUR",
    });
  });
});
