"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  Download,
  Loader2,
  Mail,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import AsyncSelect from "@/components/ui/AsyncSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useDownloadWeeklyPayoutInvoicePdf,
  useSendWeeklyPayoutInvoiceEmail,
} from "@/hooks/usePackagePlans";
import { getRestaurants } from "@/services/restaurant";
import type {
  WeeklyPayoutInvoice,
  WeeklyPayoutInvoiceParams,
} from "@/services/packagePlans";
import { useGlobalCurrency } from "@/hooks/useGlobalCurrency";
import { formatMoney } from "@/lib/currency";
import {
  calendarDateToNextUtcIso,
  calendarDateToUtcIso,
  compareCalendarDates,
  normalizeCalendarDateInput,
} from "@/lib/calendar-date";
import { generatedInvoiceKeys } from "@/hooks/useGeneratedInvoices";
import {
  classifyManualInvoiceError,
  generateManualRestaurantInvoice,
  previewManualRestaurantInvoice,
  type ManualInvoiceErrorKind,
  type ManualRestaurantInvoicePreviewRequest,
} from "@/services/manualRestaurantInvoices";

type RestaurantOption = {
  id: string;
  displayNumber?: number | string | null;
  name?: string | null;
  email?: string | null;
  billingEmail?: string | null;
  restaurantName?: string | null;
};

const formatShopId = (displayNumber?: number | string | null) => {
  const normalized = String(displayNumber ?? "").trim();

  return /^\d+$/.test(normalized) ? `#${normalized}` : null;
};

const formatInputDate = (date: Date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getDefaultRange = () => {
  const toDate = new Date();
  const fromDate = new Date();
  fromDate.setDate(toDate.getDate() - 7);

  return {
    fromDate: formatInputDate(fromDate),
    toDate: formatInputDate(toDate),
  };
};

const numberValue = (value?: string | number | null) => {
  const numeric = Number(value ?? 0);

  return Number.isFinite(numeric) ? numeric : 0;
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const prettyLabel = (value?: string | null) => {
  if (!value) return "-";

  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getRestaurantLabel = (restaurant: RestaurantOption) => {
  return (
    restaurant.name ||
    restaurant.restaurantName ||
    restaurant.billingEmail ||
    restaurant.email ||
    formatShopId(restaurant.displayNumber) ||
    "-"
  );
};

const createIdempotencyKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `invoice-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function WeeklyPayoutInvoicePanel() {
  const invoicing = useTranslations("invoicing");
  const router = useRouter();
  const queryClient = useQueryClient();
  const globalCurrency = useGlobalCurrency();
  const range = useMemo(() => getDefaultRange(), []);
  const [restaurantId, setRestaurantId] = useState("");
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<RestaurantOption | null>(null);
  const [fromDate, setFromDate] = useState(range.fromDate);
  const [toDate, setToDate] = useState(range.toDate);
  const [email, setEmail] = useState("");
  const [invoiceLocale, setInvoiceLocale] = useState<"en" | "de">("de");
  const [generationConfirmed, setGenerationConfirmed] = useState(false);
  const [invoice, setInvoice] = useState<WeeklyPayoutInvoice | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [formError, setFormError] = useState<ManualInvoiceErrorKind | null>(
    null,
  );
  const [generatedInvoiceNumber, setGeneratedInvoiceNumber] = useState("");
  const submitInFlightRef = useRef(false);

  const previewInvoice = useMutation({
    mutationFn: previewManualRestaurantInvoice,
    onSuccess: (response) => {
      setInvoice(response.data);
      setIdempotencyKey(createIdempotencyKey());
      setGenerationConfirmed(false);
      setFormError(null);
      setGeneratedInvoiceNumber("");
    },
    onError: (error) => setFormError(classifyManualInvoiceError(error)),
  });
  const generateInvoice = useMutation({
    mutationFn: generateManualRestaurantInvoice,
    onSuccess: async (response) => {
      submitInFlightRef.current = false;
      setGeneratedInvoiceNumber(response.data.invoiceNumber);
      setFormError(null);
      await queryClient.invalidateQueries({
        queryKey: generatedInvoiceKeys.lists(),
      });
      router.push("/invoicing/generated-history");
    },
    onError: (error) => {
      submitInFlightRef.current = false;
      setFormError(classifyManualInvoiceError(error));
    },
  });
  const downloadInvoice = useDownloadWeeklyPayoutInvoicePdf();
  const sendInvoiceEmail = useSendWeeklyPayoutInvoiceEmail();

  const currency = globalCurrency;
  const periodComparison = compareCalendarDates(fromDate, toDate);
  const hasValidPeriod = periodComparison !== null && periodComparison <= 0;
  const canSubmit = Boolean(restaurantId && fromDate && toDate);

  const resetPreview = () => {
    setInvoice(null);
    setGenerationConfirmed(false);
    setIdempotencyKey("");
    setFormError(null);
    setGeneratedInvoiceNumber("");
    submitInFlightRef.current = false;
    previewInvoice.reset();
    generateInvoice.reset();
  };

  const fetchRestaurantOptions = useCallback(
    async ({ search, page }: { search: string; page: number }) => {
      return getRestaurants({
        page,
        limit: 10,
        search: search.trim() || undefined,
        includeInactive: false,
      });
    },
    [],
  );

  const buildParams = (): WeeklyPayoutInvoiceParams | null => {
    const fromDateIso = calendarDateToUtcIso(fromDate);
    const toDateIso = calendarDateToNextUtcIso(toDate);

    if (!restaurantId || !fromDateIso || !toDateIso) return null;

    return {
      restaurantId,
      fromDate: fromDateIso,
      toDate: toDateIso,
    };
  };

  const handlePreview = () => {
    const params = buildParams();
    if (!params || !hasValidPeriod) {
      setFormError("validation");
      return;
    }

    const previewRequest: ManualRestaurantInvoicePreviewRequest = {
      ...params,
      locale: invoiceLocale,
    };
    previewInvoice.mutate(previewRequest);
  };

  const handleGenerate = () => {
    const params = buildParams();
    if (
      !params ||
      !generationConfirmed ||
      !idempotencyKey ||
      submitInFlightRef.current
    ) {
      return;
    }

    submitInFlightRef.current = true;
    generateInvoice.mutate({
      restaurantId: params.restaurantId,
      period: { from: params.fromDate, to: params.toDate },
      locale: invoiceLocale,
      idempotencyKey,
    });
  };

  const handleDownload = () => {
    const params = buildParams();
    if (!params) return;

    downloadInvoice.mutate(params);
  };

  const handleSendEmail = () => {
    const params = buildParams();
    if (!params) return;

    sendInvoiceEmail.mutate({
      ...params,
      email: email.trim() || undefined,
    });
  };

  return (
    <section className="rounded-[18px] border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ReceiptText size={20} />
          </div>
          <h3 className="text-lg font-semibold text-gray-950">
            {invoicing("weeklyPayoutInvoice")}
          </h3>
          <p className="mt-1 max-w-[640px] text-sm leading-6 text-gray-500">
            {invoicing("weeklyPayoutInvoiceDescription")}
          </p>
        </div>

        {invoice ? (
          <div className="rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-800">
            <p className="font-semibold">
              {invoice.invoiceNumber || invoicing("weeklyPayoutInvoiceReady")}
            </p>
            <p className="mt-1 text-xs text-green-700">
              {formatDate(invoice.period?.from)} -{" "}
              {formatDate(invoice.period?.to)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
        <div className="grid gap-4 rounded-2xl bg-gray-50 p-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">
              {invoicing("restaurant")}
            </label>
            <AsyncSelect
              value={selectedRestaurant}
              onChange={(restaurant: RestaurantOption | null) => {
                setSelectedRestaurant(restaurant);
                setRestaurantId(restaurant?.id || "");
                resetPreview();
              }}
              placeholder={invoicing("selectRestaurant")}
              searchPlaceholder={invoicing("searchRestaurant")}
              fetchOptions={fetchRestaurantOptions}
              getOptionLabel={getRestaurantLabel}
              renderOption={(restaurant: RestaurantOption) => (
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {getRestaurantLabel(restaurant)}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-gray-400">
                    {[
                      formatShopId(restaurant.displayNumber)
                        ? `${invoicing("shopId")} ${formatShopId(restaurant.displayNumber)}`
                        : null,
                      restaurant.billingEmail || restaurant.email,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "-"}
                  </p>
                </div>
              )}
            />
          </div>

          <div>
            <label
              htmlFor="restaurant-invoice-from"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              {invoicing("periodFrom")}
            </label>
            <Input
              id="restaurant-invoice-from"
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(
                  normalizeCalendarDateInput(
                    event.currentTarget.value,
                    event.currentTarget.valueAsDate,
                  ) ?? event.currentTarget.value,
                );
                resetPreview();
              }}
              className="h-11 rounded-xl bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="restaurant-invoice-to"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              {invoicing("periodTo")}
            </label>
            <Input
              id="restaurant-invoice-to"
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(
                  normalizeCalendarDateInput(
                    event.currentTarget.value,
                    event.currentTarget.valueAsDate,
                  ) ?? event.currentTarget.value,
                );
                resetPreview();
              }}
              className="h-11 rounded-xl bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="restaurant-invoice-locale"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              {invoicing("invoiceLocale")}
            </label>
            <select
              id="restaurant-invoice-locale"
              value={invoiceLocale}
              onChange={(event) => {
                setInvoiceLocale(event.target.value as "en" | "de");
                resetPreview();
              }}
              className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="de">{invoicing("localeGerman")}</option>
              <option value="en">{invoicing("localeEnglish")}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="restaurant-invoice-email"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              {invoicing("emailOverride")}
            </label>
            <Input
              id="restaurant-invoice-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={invoicing("emailOverridePlaceholder")}
              className="h-11 rounded-xl bg-white"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4">
          <p className="text-sm font-semibold text-gray-950">
            {invoicing("weeklyPayoutActions")}
          </p>
          <p className="mt-1 text-xs leading-5 text-gray-500">
            {selectedRestaurant
              ? getRestaurantLabel(selectedRestaurant)
              : invoicing("selectRestaurantForPayout")}
          </p>

          <div className="mt-4 grid gap-2">
            <Button
              type="button"
              variant="primary"
              onClick={handlePreview}
              disabled={!canSubmit || previewInvoice.isPending}
              className="h-11 rounded-xl"
            >
              {previewInvoice.isPending ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <ReceiptText size={17} />
              )}
              {invoicing("previewPayoutInvoice")}
            </Button>
            {invoice ? (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <label className="flex cursor-pointer items-start gap-2 text-xs leading-5 text-gray-700">
                  <input
                    type="checkbox"
                    checked={generationConfirmed}
                    onChange={(event) =>
                      setGenerationConfirmed(event.target.checked)
                    }
                    className="mt-1"
                  />
                  <span>{invoicing("confirmManualGeneration")}</span>
                </label>
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleGenerate}
                  disabled={!generationConfirmed || generateInvoice.isPending}
                  aria-describedby="manual-generation-status"
                  className="mt-3 h-11 w-full rounded-xl"
                >
                  {generateInvoice.isPending ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={17} />
                  )}
                  {invoicing("generateRestaurantInvoice")}
                </Button>
                <p
                  id="manual-generation-status"
                  role="status"
                  aria-live="polite"
                  className="mt-2 text-xs leading-5 text-gray-600"
                >
                  {invoicing("manualGenerationReady")}
                </p>
              </div>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleDownload}
                disabled={!canSubmit || downloadInvoice.isPending}
                className="h-11 rounded-xl px-4"
              >
                {downloadInvoice.isPending ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Download size={17} />
                )}
                {invoicing("downloadPdf")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSendEmail}
                disabled={!canSubmit || sendInvoiceEmail.isPending}
                className="h-11 rounded-xl px-4"
              >
                {sendInvoiceEmail.isPending ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Mail size={17} />
                )}
                {invoicing("sendEmail")}
              </Button>
            </div>
          </div>

          <Link
            href="/invoicing/generated-history"
            className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {invoicing("viewInvoiceHistory")}
          </Link>

          {formError ? (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-primary"
            >
              {invoicing(`manualInvoiceError.${formError}`)}
            </p>
          ) : null}
          {generatedInvoiceNumber ? (
            <p
              role="status"
              className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-xs text-green-800"
            >
              {invoicing("manualGenerationSuccess", {
                invoiceNumber: generatedInvoiceNumber,
              })}
            </p>
          ) : null}
        </div>
      </div>

      {invoice ? (
        <PayoutPreview
          invoice={invoice}
          currency={currency}
          selectedRestaurant={selectedRestaurant}
        />
      ) : null}
    </section>
  );
}

function PayoutPreview({
  invoice,
  currency,
  selectedRestaurant,
}: {
  invoice: WeeklyPayoutInvoice;
  currency: string;
  selectedRestaurant: RestaurantOption | null;
}) {
  const invoicing = useTranslations("invoicing");
  const monthlyBilling = invoice.monthlyBilling?.months ?? [];
  const shopId = formatShopId(
    invoice.restaurant?.displayNumber ?? selectedRestaurant?.displayNumber,
  );
  const transactionFeeLabel = invoice.totals
    ?.restaurantTransactionFeesTaxIncluded
    ? invoicing("restaurantTransactionFeesTaxIncluded")
    : invoicing("restaurantTransactionFeesTaxExcluded");
  const serviceFeeLabel = invoice.totals?.serviceFeeTaxIncluded
    ? invoicing("serviceFeeTaxIncluded")
    : invoicing("serviceFeeTaxExcluded");
  const commissionTreatment = invoice.totals?.platformCommissionTreatment;
  const isCommissionBilledSeparately =
    commissionTreatment === "BILLED_SEPARATELY_NOT_DEDUCTED";
  const isCommissionDeductedAsServiceFee =
    commissionTreatment === "DEDUCTED_AS_SERVICE_FEE";
  const reconciliationHelpKey = isCommissionDeductedAsServiceFee
    ? "payoutReconciliationHelpDeducted"
    : isCommissionBilledSeparately
      ? "payoutReconciliationHelpBilledSeparately"
      : "payoutReconciliationHelp";
  const monthlyCommissionLabel = isCommissionDeductedAsServiceFee
    ? invoicing("serviceFeeAccruedDeductedThisMonth")
    : isCommissionBilledSeparately
      ? invoicing("commissionAccruedThisMonth")
      : invoicing("commissionThisMonth");

  return (
    <div className="mt-5 rounded-2xl border border-gray-100 bg-gray-50 p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-base font-semibold text-gray-950">
            {invoicing("payoutSummary")}
          </h4>
          <p className="mt-1 text-xs leading-5 text-gray-600">
            {invoicing("payoutSummaryDescription")}
          </p>
        </div>
        {shopId ? (
          <p className="shrink-0 text-sm font-semibold tabular-nums text-gray-700">
            {invoicing("shopId")} {shopId}
          </p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <PayoutMetric
          label={invoicing("ordersCount")}
          value={String(numberValue(invoice.totals?.ordersCount))}
        />
        <PayoutMetric
          label={invoicing("platformCollectedAmount")}
          value={formatMoney(invoice.totals?.platformCollectedAmount, currency)}
        />
        {isCommissionBilledSeparately ? (
          <PayoutMetric
            label={invoicing("commissionAccruedSeparately")}
            value={formatMoney(
              invoice.totals?.platformCommissionAmount,
              currency,
            )}
          />
        ) : null}
        <PayoutMetric
          label={transactionFeeLabel}
          value={formatMoney(
            invoice.totals?.restaurantTransactionFeeAmount,
            currency,
          )}
        />
        <PayoutMetric
          label={serviceFeeLabel}
          value={formatMoney(
            invoice.totals?.serviceFeeDeductedAmount,
            currency,
          )}
        />
        <PayoutMetric
          label={invoicing("previousPayoutsDeducted")}
          value={formatMoney(invoice.totals?.previousPayoutAmount, currency)}
        />
        <PayoutMetric
          label={invoicing("totalPayoutDeductions")}
          value={formatMoney(invoice.totals?.totalDeductionsAmount, currency)}
        />
        <PayoutMetric
          label={invoicing("netRestaurantPayout")}
          value={formatMoney(invoice.totals?.restaurantPayoutAmount, currency)}
          emphasis
        />
        <PayoutMetric
          label={invoicing("reconciliationDifference")}
          value={formatMoney(
            invoice.totals?.reconciliationDifferenceAmount,
            currency,
          )}
        />
      </div>
      <p className="mt-3 text-xs leading-5 text-gray-600">
        {invoicing(reconciliationHelpKey)}
      </p>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <PayoutMetric
          label={invoicing("billingInterval")}
          value={prettyLabel(invoice.subscription?.billingInterval)}
        />
        <PayoutMetric
          label={invoicing("payoutCycle")}
          value={prettyLabel(invoice.subscription?.payoutCycle)}
        />
        <PayoutMetric
          label={invoicing("billingEmail")}
          value={invoice.restaurant?.billingEmail || "-"}
        />
      </div>

      {monthlyBilling.length > 0 ? (
        <div className="mt-5 overflow-x-auto rounded-2xl bg-white">
          <div className="grid min-w-[700px] grid-cols-[100px_repeat(4,minmax(120px,1fr))] gap-3 border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase text-gray-400">
            <span>{invoicing("billingMonth")}</span>
            <span className="text-right">{monthlyCommissionLabel}</span>
            <span className="text-right">
              {invoicing("commissionRemaining")}
            </span>
            <span className="text-right">
              {invoicing("monthlyFeeCollected")}
            </span>
            <span className="text-right">
              {invoicing("monthlyFeeOutstanding")}
            </span>
          </div>
          {monthlyBilling.map((month) => (
            <div
              key={month.month || "month"}
              className="grid min-w-[700px] grid-cols-[100px_repeat(4,minmax(120px,1fr))] gap-3 border-b border-gray-50 px-4 py-3 text-sm last:border-b-0"
            >
              <span className="font-medium text-gray-900">
                {month.month || "-"}
              </span>
              <span className="text-right text-gray-600">
                {formatMoney(month.commissionDeductedThisMonth, currency)}
              </span>
              <span className="text-right text-gray-600">
                {formatMoney(month.commissionCapRemaining, currency)}
              </span>
              <span className="text-right text-gray-600">
                {formatMoney(month.monthlyFeeDeductedThisMonth, currency)}
              </span>
              <span className="text-right font-semibold text-primary">
                {formatMoney(month.monthlyFeeOutstandingAmount, currency)}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PayoutMetric({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-white p-4">
      <p className="text-xs font-semibold uppercase leading-5 text-gray-500">
        {label}
      </p>
      <p
        className={`mt-2 break-words text-base font-bold tabular-nums ${
          emphasis ? "text-green" : "text-gray-950"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
