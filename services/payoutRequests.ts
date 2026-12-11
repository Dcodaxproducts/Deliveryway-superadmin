import api from "@/lib/axios";

type RecordValue = Record<string, unknown>;

export type RestaurantWallet = {
  type: string | null;
  balance: number | null;
  ledgerBalance: number | null;
  totalOrderAmount: number | null;
  platformCollectedAmount: number | null;
  platformHeldAmount: number | null;
  serviceFeeAmount: number | null;
  serviceFeeTaxIncluded: boolean | null;
  restaurantTransactionFeeAmount: number | null;
  restaurantTransactionFeesTaxIncluded: boolean | null;
  billingMonth: string | null;
  totalDeductionsAmount: number | null;
  currentNetAmount: number | null;
  reconciliationDifferenceAmount: number | null;
  availablePayoutBalance: number | null;
  currency: string | null;
  payoutCycle: string | null;
  payoutTimezone: string | null;
  nextPayoutAt: string | null;
  automaticPayout: {
    enabled: boolean;
    provider: string | null;
    status: string | null;
    reason: string | null;
  };
  customerWalletExposure: RecordValue;
};

export type RestaurantPayoutRequest = {
  id: string;
  amount: number | null;
  currency: string | null;
  status: string | null;
  bankDetails: RecordValue;
  note: string | null;
  paymentReference: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type MarkRestaurantPayoutPaidPayload = {
  paymentReference?: string;
  note?: string;
};

const isRecord = (value: unknown): value is RecordValue =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const getRecord = (value: unknown): RecordValue =>
  isRecord(value) ? value : {};

const getString = (value: unknown, fallback: string | null = null) => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
};

const getNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const unwrapData = (response: unknown) => {
  const record = getRecord(response);
  return record.data ?? response;
};

const firstRecord = (...values: unknown[]) => {
  for (const value of values) {
    if (isRecord(value)) return value;
  }

  return {};
};

const firstArray = (...values: unknown[]) => {
  for (const value of values) {
    if (Array.isArray(value)) return value;
  }

  return [];
};

export const normalizeWallet = (response: unknown): RestaurantWallet => {
  const data = getRecord(unwrapData(response));
  const wallet = firstRecord(data.wallet, data.account, data);
  const automaticPayout = getRecord(wallet.automaticPayout);

  return {
    type: getString(wallet.type, "RESTAURANT_WALLET"),
    balance: getNumber(
      wallet.balance ?? wallet.availableBalance ?? wallet.amount,
    ),
    ledgerBalance: getNumber(wallet.ledgerBalance ?? wallet.balance),
    totalOrderAmount: getNumber(wallet.totalOrderAmount),
    platformCollectedAmount: getNumber(
      wallet.platformCollectedAmount ?? wallet.grossCollectedAmount,
    ),
    platformHeldAmount: getNumber(
      wallet.platformHeldAmount ?? wallet.platformCollectedAmount,
    ),
    serviceFeeAmount: getNumber(wallet.serviceFeeAmount),
    serviceFeeTaxIncluded:
      typeof wallet.serviceFeeTaxIncluded === "boolean"
        ? wallet.serviceFeeTaxIncluded
        : null,
    restaurantTransactionFeeAmount: getNumber(
      wallet.restaurantTransactionFeeAmount,
    ),
    restaurantTransactionFeesTaxIncluded:
      typeof wallet.restaurantTransactionFeesTaxIncluded === "boolean"
        ? wallet.restaurantTransactionFeesTaxIncluded
        : null,
    billingMonth: getString(wallet.billingMonth),
    totalDeductionsAmount: getNumber(wallet.totalDeductionsAmount),
    currentNetAmount: getNumber(
      wallet.currentNetAmount ?? wallet.currentPeriodNetContributionAmount,
    ),
    reconciliationDifferenceAmount: getNumber(
      wallet.reconciliationDifferenceAmount,
    ),
    availablePayoutBalance: getNumber(
      wallet.availablePayoutBalance ?? wallet.availableBalance,
    ),
    currency: getString(wallet.currency ?? data.currency),
    payoutCycle: getString(wallet.payoutCycle),
    payoutTimezone: getString(wallet.payoutTimezone),
    nextPayoutAt: getString(wallet.nextPayoutAt),
    automaticPayout: {
      enabled: automaticPayout.enabled === true,
      provider: getString(automaticPayout.provider),
      status: getString(automaticPayout.status),
      reason: getString(automaticPayout.reason),
    },
    customerWalletExposure: firstRecord(
      wallet.customerWalletExposure,
      data.customerWalletExposure,
    ),
  };
};

const normalizePayoutRequest = (
  value: unknown,
): RestaurantPayoutRequest | null => {
  if (!isRecord(value)) return null;

  return {
    id: getString(value.id, "payout-request") ?? "payout-request",
    amount: getNumber(value.amount),
    currency: getString(value.currency),
    status: getString(value.status),
    bankDetails: getRecord(value.bankDetails),
    note: getString(value.note),
    paymentReference: getString(value.paymentReference),
    createdAt: getString(value.createdAt),
    updatedAt: getString(value.updatedAt),
  };
};

export type RestaurantPayoutRequestsPage = {
  data: RestaurantPayoutRequest[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

const normalizePayoutRequests = (
  response: unknown,
  page: number,
  limit: number,
): RestaurantPayoutRequestsPage => {
  const data = unwrapData(response);
  const record = getRecord(data);
  const rows = firstArray(
    data,
    record.items,
    record.requests,
    record.payoutRequests,
    record.data,
  );
  const requests = rows
    .map(normalizePayoutRequest)
    .filter((request): request is RestaurantPayoutRequest => Boolean(request));
  const responseRecord = getRecord(response);
  const meta = firstRecord(responseRecord.meta, record.meta);
  const normalizedLimit = getNumber(meta.limit) ?? limit;
  const total = getNumber(meta.total) ?? requests.length;

  return {
    data: requests,
    meta: {
      page: getNumber(meta.page) ?? page,
      limit: normalizedLimit,
      total,
      totalPages:
        getNumber(meta.totalPages) ??
        Math.max(1, Math.ceil(total / normalizedLimit)),
    },
  };
};

export const getRestaurantWallet = async (restaurantId: string) => {
  const { data } = await api.get(
    `/payments/restaurants/${restaurantId}/wallet`,
  );
  return normalizeWallet(data);
};

export const getRestaurantPayoutRequests = async (
  restaurantId: string,
  page = 1,
  limit = 10,
) => {
  const { data } = await api.get(
    `/payments/restaurants/${restaurantId}/payout-requests`,
    { params: { page, limit } },
  );
  return normalizePayoutRequests(data, page, limit);
};

export const approveRestaurantPayoutRequest = async (id: string) => {
  const { data } = await api.post(
    `/payments/restaurant-payout-requests/${id}/approve`,
  );
  return data;
};

export const rejectRestaurantPayoutRequest = async (id: string) => {
  const { data } = await api.post(
    `/payments/restaurant-payout-requests/${id}/reject`,
  );
  return data;
};

export const markRestaurantPayoutRequestPaid = async (
  id: string,
  payload: MarkRestaurantPayoutPaidPayload,
) => {
  const { data } = await api.post(
    `/payments/restaurant-payout-requests/${id}/mark-paid`,
    payload,
  );
  return data;
};
