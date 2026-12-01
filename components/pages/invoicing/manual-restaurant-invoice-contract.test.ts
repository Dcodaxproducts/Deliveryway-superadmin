import { describe, expect, it } from "vitest";
import type { ManualRestaurantInvoiceRequest } from "@/services/manualRestaurantInvoices";
describe("manual restaurant invoice adapter contract", () => {
  it("requires restaurant, bounded period, locale and idempotency key", () => {
    const request: ManualRestaurantInvoiceRequest = {
      restaurantId: "restaurant-1",
      period: {
        from: "2026-11-01T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
      },
      locale: "de",
      idempotencyKey: "restaurant-1:2026-11:de",
    };
    expect(request.period.from < request.period.to).toBe(true);
    expect(request.locale).toBe("de");
  });
});
