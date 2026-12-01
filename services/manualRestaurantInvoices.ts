import api from "@/lib/axios";
export type RestaurantInvoiceLocale = "en" | "de";
export type ManualRestaurantInvoiceRequest = {
  restaurantId: string;
  period: { from: string; to: string };
  locale: RestaurantInvoiceLocale;
  idempotencyKey: string;
};
export type ManualRestaurantInvoiceResult = {
  id: string;
  invoiceNumber: string;
  status: "GENERATED" | "SENT";
  createdAt: string;
};
export type ManualRestaurantInvoiceResponse = {
  data: ManualRestaurantInvoiceResult;
};
/** Reserved contract. Do not call until the API exposes this endpoint. */
export const generateManualRestaurantInvoice = async (
  request: ManualRestaurantInvoiceRequest,
): Promise<ManualRestaurantInvoiceResponse> => {
  const { data } = await api.post<ManualRestaurantInvoiceResponse>(
    "/admin/package-plans/payouts/invoice/generate",
    request,
    { headers: { "Idempotency-Key": request.idempotencyKey } },
  );
  return data;
};
