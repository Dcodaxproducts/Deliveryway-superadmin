import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import api from "@/lib/axios";
import {
  classifyManualInvoiceError,
  generateManualRestaurantInvoice,
  previewManualRestaurantInvoice,
  type ManualRestaurantInvoiceRequest,
} from "@/services/manualRestaurantInvoices";

vi.mock("@/lib/axios", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const mockedApi = vi.mocked(api);

const request: ManualRestaurantInvoiceRequest = {
  restaurantId: "restaurant-1",
  period: {
    from: "2026-11-01T00:00:00.000Z",
    to: "2026-12-01T00:00:00.000Z",
  },
  locale: "de",
  idempotencyKey: "invoice-key-123",
};

beforeEach(() => vi.clearAllMocks());

describe("manual restaurant invoice adapter", () => {
  it("previews through the non-mutating endpoint with locale", async () => {
    vi.mocked(mockedApi.get).mockResolvedValue({
      data: { data: { invoiceNumber: "PREVIEW" } },
    });

    await previewManualRestaurantInvoice({
      restaurantId: "restaurant-1",
      fromDate: request.period.from,
      toDate: request.period.to,
      locale: "de",
    });

    expect(mockedApi.get).toHaveBeenCalledWith(
      "/admin/package-plans/payouts/invoice/preview",
      {
        params: {
          restaurantId: "restaurant-1",
          fromDate: request.period.from,
          toDate: request.period.to,
          locale: "de",
        },
      },
    );
  });

  it("sends identical header/body keys and safely replays the same request", async () => {
    const response = {
      data: {
        data: {
          id: "invoice-1",
          invoiceNumber: "INV-1",
          status: "SENT" as const,
          createdAt: "2026-12-01T10:00:00.000Z",
        },
      },
    };
    vi.mocked(mockedApi.post).mockResolvedValue(response);

    await generateManualRestaurantInvoice(request);
    await generateManualRestaurantInvoice(request);

    expect(mockedApi.post).toHaveBeenCalledTimes(2);
    for (const call of vi.mocked(mockedApi.post).mock.calls) {
      expect(call).toEqual([
        "/admin/package-plans/payouts/invoice/generate",
        request,
        { headers: { "Idempotency-Key": request.idempotencyKey } },
      ]);
    }
  });

  it.each([
    [400, "validation"],
    [422, "validation"],
    [403, "permission"],
    [409, "conflict"],
    [500, "unknown"],
  ] as const)("maps HTTP %s without exposing server prose", (status, kind) => {
    const error = new axios.AxiosError(
      "unsafe server message",
      "ERR_BAD_RESPONSE",
      undefined,
      undefined,
      {
        status,
        statusText: "Error",
        headers: {},
        config: { headers: {} as never },
        data: { message: ["unsafe", "server", "prose"].join(" ") },
      },
    );
    expect(classifyManualInvoiceError(error)).toBe(kind);
  });

  it("maps connection failures to a localized network state", () => {
    expect(classifyManualInvoiceError(new axios.AxiosError("offline"))).toBe(
      "network",
    );
  });
});
