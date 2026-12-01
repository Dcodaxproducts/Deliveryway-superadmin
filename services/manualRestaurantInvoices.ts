import axios from "axios";

import api from "@/lib/axios";
import type { WeeklyPayoutInvoice } from "@/services/packagePlans";

export type RestaurantInvoiceLocale = "en" | "de";

export type ManualRestaurantInvoicePreviewRequest = {
  restaurantId: string;
  fromDate: string;
  toDate: string;
  locale?: RestaurantInvoiceLocale;
};

export type ManualRestaurantInvoicePreviewResponse = {
  data: WeeklyPayoutInvoice;
};

export type ManualRestaurantInvoiceRequest = {
  restaurantId: string;
  period: { from: string; to: string };
  locale: RestaurantInvoiceLocale;
  idempotencyKey: string;
};

export type ManualRestaurantInvoiceResult = {
  id: string;
  invoiceNumber: string;
  status: "SENT";
  createdAt: string;
};

export type ManualRestaurantInvoiceResponse = {
  data: ManualRestaurantInvoiceResult;
};

export type ManualInvoiceErrorKind =
  "validation" | "conflict" | "permission" | "network" | "unknown";

export const previewManualRestaurantInvoice = async (
  request: ManualRestaurantInvoicePreviewRequest,
): Promise<ManualRestaurantInvoicePreviewResponse> => {
  const { data } = await api.get<ManualRestaurantInvoicePreviewResponse>(
    "/admin/package-plans/payouts/invoice/preview",
    { params: request },
  );
  return data;
};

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

export const classifyManualInvoiceError = (
  error: unknown,
): ManualInvoiceErrorKind => {
  if (!axios.isAxiosError(error) || !error.response) return "network";

  if (error.response.status === 403) return "permission";
  if (error.response.status === 409) return "conflict";
  if (error.response.status === 400 || error.response.status === 422) {
    return "validation";
  }
  return "unknown";
};
