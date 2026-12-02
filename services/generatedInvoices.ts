import api from "@/lib/axios";

export type GeneratedInvoiceKind =
  | "ORDER"
  | "WEEKLY_PAYOUT"
  | "MONTHLY_SUBSCRIPTION"
  | "SUBSCRIPTION"
  | "PAYOUT"
  | string;

export type GeneratedInvoiceStatus =
  | "DRAFT"
  | "GENERATED"
  | "SENT"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "VOID"
  | string;

export type GeneratedInvoicesParams = {
  kind?: GeneratedInvoiceKind;
  excludeKind?: GeneratedInvoiceKind;
  status?: GeneratedInvoiceStatus;
  fromDate?: string;
  toDate?: string;
  restaurantId?: string;
  branchId?: string;
  page?: number;
  limit?: number;
};

export type GeneratedInvoiceSnapshot = {
  id?: string | null;
  name?: string | null;
  email?: string | null;
};

export type GeneratedInvoicePeriod = {
  from?: string | null;
  to?: string | null;
  start?: string | null;
  end?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

export type GeneratedInvoiceLastSent = {
  at?: string | null;
  sentAt?: string | null;
  email?: string | null;
  to?: string | null;
  by?: string | null;
};

export type GeneratedInvoice = {
  id: string;
  invoiceNumber?: string | null;
  kind?: GeneratedInvoiceKind | null;
  status?: GeneratedInvoiceStatus | null;
  tenantSnapshot?: GeneratedInvoiceSnapshot | null;
  restaurantSnapshot?: GeneratedInvoiceSnapshot | null;
  branchSnapshot?: GeneratedInvoiceSnapshot | null;
  tenant?: GeneratedInvoiceSnapshot | null;
  restaurant?: GeneratedInvoiceSnapshot | null;
  branch?: GeneratedInvoiceSnapshot | null;
  orderId?: string | null;
  subscriptionId?: string | null;
  linkedOrderId?: string | null;
  linkedSubscriptionId?: string | null;
  period?: GeneratedInvoicePeriod | null;
  periodFrom?: string | null;
  periodTo?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
  currency?: string | null;
  totalAmount?: string | number | null;
  amount?: string | number | null;
  sentCount?: string | number | null;
  downloadCount?: string | number | null;
  downloadsCount?: string | number | null;
  lastSent?: GeneratedInvoiceLastSent | null;
  lastSentAt?: string | null;
  lastSentEmail?: string | null;
  documentType?: string | null;
  mimeType?: string | null;
  createdAt?: string | null;
  generatedAt?: string | null;
};

export type GeneratedInvoicesResponse = {
  success?: boolean;
  data?: GeneratedInvoice[];
  meta?: {
    page?: number;
    total?: number;
    totalPages?: number;
    hasMore?: boolean;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
    limit?: number;
  };
  message?: string;
};

const cleanGeneratedInvoiceParams = (params?: GeneratedInvoicesParams) => {
  if (!params) return undefined;

  const cleaned = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
};

export const getGeneratedInvoices = async (
  params?: GeneratedInvoicesParams,
): Promise<GeneratedInvoicesResponse> => {
  const { data } = await api.get("/admin/reports/generated-invoices", {
    params: cleanGeneratedInvoiceParams(params),
  });

  return data;
};

export const cancelGeneratedInvoice = async (invoiceId: string) => {
  const { data } = await api.post(
    `/admin/reports/generated-invoices/${invoiceId}/cancel`,
  );
  return data;
};

export const recreateGeneratedInvoice = async (invoiceId: string) => {
  const { data } = await api.post(
    `/admin/reports/generated-invoices/${invoiceId}/recreate`,
  );
  return data;
};

export const resendGeneratedInvoice = async (invoiceId: string) => {
  const { data } = await api.post(
    `/admin/reports/generated-invoices/${invoiceId}/resend`,
  );
  return data;
};

export const getGeneratedInvoicePdf = async (
  invoiceId: string,
  kind?: GeneratedInvoiceKind | null,
) => {
  const { data } = await api.get<Blob>(
    `/admin/reports/generated-invoices/${invoiceId}/pdf`,
    {
      params: kind ? { kind } : undefined,
      responseType: "blob",
    },
  );

  return data;
};
