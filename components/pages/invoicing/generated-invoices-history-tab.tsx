"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FileText, Loader2, Mail, Search } from "lucide-react";
import { toast } from "sonner";

import AsyncSelect from "@/components/ui/AsyncSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataPagination } from "@/components/ui/data-pagination";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useCancelGeneratedInvoice,
  useGetGeneratedInvoices,
  useRecreateGeneratedInvoice,
  useResendGeneratedInvoice,
} from "@/hooks/useGeneratedInvoices";
import { formatPeriodDate } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { getRestaurants } from "@/services/restaurant";
import { getGeneratedInvoicePdf } from "@/services/generatedInvoices";
import type {
  GeneratedInvoice,
  GeneratedInvoiceKind,
  GeneratedInvoiceStatus,
} from "@/services/generatedInvoices";

type RestaurantOption = {
  id: string;
  name?: string | null;
  restaurantName?: string | null;
  email?: string | null;
  billingEmail?: string | null;
};

type GeneratedInvoiceFilter = "ALL" | GeneratedInvoiceKind;
type GeneratedStatusFilter = "ALL" | GeneratedInvoiceStatus;

const ALL_FILTER = "ALL";
const KIND_OPTIONS = [
  { value: ALL_FILTER, labelKey: "allKinds" },
  { value: "WEEKLY_PAYOUT", labelKey: "weeklyPayout" },
  { value: "MONTHLY_SUBSCRIPTION", labelKey: "monthlySubscription" },
  { value: "SUBSCRIPTION", labelKey: "subscription" },
];
const STATUS_OPTIONS = [
  { value: ALL_FILTER, labelKey: "allStatuses" },
  { value: "DRAFT", labelKey: "draft" },
  { value: "GENERATED", labelKey: "generated" },
  { value: "SENT", labelKey: "sent" },
  { value: "PAID", labelKey: "paid" },
  { value: "FAILED", labelKey: "failed" },
  { value: "CANCELLED", labelKey: "cancelled" },
  { value: "VOID", labelKey: "void" },
];

const formatDate = (value: string | null | undefined, locale: string) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatDateTime = (value: string | null | undefined, locale: string) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
};

const DTO_LABEL_KEYS: Record<string, string> = {
  WEEKLY_PAYOUT: "weeklyPayout",
  MONTHLY_SUBSCRIPTION: "monthlySubscription",
  SUBSCRIPTION: "subscription",
  DRAFT: "draft",
  GENERATED: "generated",
  SENT: "sent",
  PAID: "paid",
  FAILED: "failed",
  CANCELLED: "cancelled",
  VOID: "void",
};

const numericValue = (value?: string | number | null) => {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
};

const getSnapshotName = (
  invoice: GeneratedInvoice,
  snapshotKey: "tenant" | "restaurant" | "branch",
) => {
  const snapshot = invoice[`${snapshotKey}Snapshot`];
  const live = invoice[snapshotKey];

  return snapshot?.name || live?.name || "-";
};

const getPeriodStart = (invoice: GeneratedInvoice) => {
  return (
    invoice.period?.from ||
    invoice.period?.start ||
    invoice.period?.startDate ||
    invoice.periodFrom ||
    invoice.fromDate ||
    null
  );
};

const getPeriodEnd = (invoice: GeneratedInvoice) => {
  return (
    invoice.period?.to ||
    invoice.period?.end ||
    invoice.period?.endDate ||
    invoice.periodTo ||
    invoice.toDate ||
    null
  );
};

const getLinkedId = (
  invoice: GeneratedInvoice,
  translate: (key: string) => string,
) => {
  if (invoice.orderId || invoice.linkedOrderId) {
    return {
      label: translate("order"),
      value: invoice.orderId || invoice.linkedOrderId,
    };
  }

  if (invoice.subscriptionId || invoice.linkedSubscriptionId) {
    return {
      label: translate("subscription"),
      value: invoice.subscriptionId || invoice.linkedSubscriptionId,
    };
  }

  return null;
};

const getStatusClassName = (status?: string | null) => {
  const normalized = status?.toUpperCase();

  if (normalized === "PAID" || normalized === "SENT") {
    return "border-emerald-100 bg-emerald-50 text-emerald-700";
  }

  if (
    normalized === "FAILED" ||
    normalized === "CANCELLED" ||
    normalized === "VOID"
  ) {
    return "border-red-100 bg-red-50 text-red-700";
  }

  if (normalized === "DRAFT") {
    return "border-slate-200 bg-slate-50 text-slate-600";
  }

  return "border-amber-100 bg-amber-50 text-amber-700";
};

const getRestaurantLabel = (restaurant: RestaurantOption) => {
  return (
    restaurant.name ||
    restaurant.restaurantName ||
    restaurant.billingEmail ||
    restaurant.email ||
    restaurant.id
  );
};

export function GeneratedInvoicesHistoryTab() {
  const auditT = useTranslations("localizationAudit");
  const historyT = useTranslations("generatedInvoicesHistory");
  const invoicing = useTranslations("invoicing");
  const locale = useLocale();
  const dtoLabel = (value?: string | null) => {
    if (!value) return "-";
    const key = DTO_LABEL_KEYS[value.toUpperCase()];
    return key ? auditT(key) : historyT("unknownValue");
  };
  const [kind, setKind] = useState<GeneratedInvoiceFilter>(ALL_FILTER);
  const [status, setStatus] = useState<GeneratedStatusFilter>(ALL_FILTER);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [restaurant, setRestaurant] = useState<RestaurantOption | null>(null);
  const [page, setPage] = useState(1);
  const resetPagination = () => setPage(1);

  const params = useMemo(() => {
    return {
      kind: kind === ALL_FILTER ? undefined : kind,
      excludeKind: "ORDER" as const,
      status: status === ALL_FILTER ? undefined : status,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      restaurantId: restaurant?.id,
      page,
      limit: 15,
    };
  }, [fromDate, kind, page, restaurant?.id, status, toDate]);

  const generatedInvoicesQuery = useGetGeneratedInvoices(params);
  const cancelInvoice = useCancelGeneratedInvoice();
  const recreateInvoice = useRecreateGeneratedInvoice();
  const resendInvoice = useResendGeneratedInvoice();
  const [viewingInvoiceId, setViewingInvoiceId] = useState<string | null>(null);

  const handleViewInvoice = async (invoice: GeneratedInvoice) => {
    const previewWindow = window.open("", "_blank");
    if (previewWindow) previewWindow.opener = null;
    setViewingInvoiceId(invoice.id);

    try {
      const pdf = await getGeneratedInvoicePdf(invoice.id, invoice.kind);
      const url = URL.createObjectURL(pdf);

      if (previewWindow) {
        previewWindow.location.href = url;
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      previewWindow?.close();
      toast.error(auditT("unableopennvoice"));
    } finally {
      setViewingInvoiceId(null);
    }
  };
  const response = generatedInvoicesQuery.data;
  const invoices = response?.data ?? [];
  const total = response?.meta?.total ?? 0;
  const totalPages = response?.meta?.totalPages ?? 0;
  const hasMore = Boolean(
    response?.meta?.hasNextPage ?? response?.meta?.hasMore,
  );
  const isLoading =
    generatedInvoicesQuery.isLoading || generatedInvoicesQuery.isFetching;
  useEffect(() => {
    if (
      page > 1 &&
      !isLoading &&
      !generatedInvoicesQuery.isError &&
      invoices.length === 0
    ) {
      setPage(Math.max(1, totalPages));
    }
  }, [
    generatedInvoicesQuery.isError,
    invoices.length,
    isLoading,
    page,
    totalPages,
  ]);

  const fetchRestaurants = useCallback(
    async ({
      search,
      page: requestedPage,
    }: {
      search: string;
      page: number;
    }) => {
      const result = await getRestaurants({
        page: requestedPage,
        limit: 20,
        search: search || undefined,
        includeInactive: true,
      });

      return result;
    },
    [],
  );

  const clearFilters = () => {
    setKind(ALL_FILTER);
    setStatus(ALL_FILTER);
    setFromDate("");
    setToDate("");
    setRestaurant(null);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#EEF0F4] bg-[#FAFBFC] p-4">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Search className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-dark">
              {auditT("generatednvoiceistory")}
            </h2>
            <p className="text-sm text-gray-500">
              {auditT(
                "searcheneratedayoutndubscriptionocumentsithoutddingnoth",
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-dark">
              {auditT("kind")}
            </label>
            <Select
              value={kind}
              onValueChange={(value) => {
                resetPagination();
                setKind(value as GeneratedInvoiceFilter);
              }}
            >
              <SelectTrigger className="h-11 bg-white text-sm">
                <SelectValue placeholder={auditT("kind")} />
              </SelectTrigger>
              <SelectContent>
                {KIND_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {auditT(option.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-dark">
              {auditT("status")}
            </label>
            <Select
              value={status}
              onValueChange={(value) => {
                resetPagination();
                setStatus(value as GeneratedStatusFilter);
              }}
            >
              <SelectTrigger className="h-11 bg-white text-sm">
                <SelectValue placeholder={auditT("status")} />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {auditT(option.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label
              htmlFor="generated-invoices-from-date"
              className="mb-1.5 block text-sm font-medium text-dark"
            >
              {auditT("fromate")}
            </label>
            <Input
              id="generated-invoices-from-date"
              type="date"
              value={fromDate}
              onChange={(event) => {
                resetPagination();
                setFromDate(event.target.value);
              }}
              className="h-11 bg-white text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="generated-invoices-to-date"
              className="mb-1.5 block text-sm font-medium text-dark"
            >
              {auditT("toate")}
            </label>
            <Input
              id="generated-invoices-to-date"
              type="date"
              value={toDate}
              onChange={(event) => {
                resetPagination();
                setToDate(event.target.value);
              }}
              className="h-11 bg-white text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-dark">
              {auditT("restaurant")}
            </label>
            <AsyncSelect
              value={restaurant}
              onChange={(value) => {
                resetPagination();
                setRestaurant(value);
              }}
              fetchOptions={fetchRestaurants}
              placeholder={auditT("allestaurants")}
              searchPlaceholder={invoicing("searchRestaurant")}
              getOptionLabel={getRestaurantLabel}
              className="h-11 bg-white text-sm"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <Button type="button" variant="outline" onClick={clearFilters}>
            {auditT("clearilters")}
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EEF0F4] bg-white">
        <Table>
          <TableHeader className="bg-[#F8FAFC]">
            <TableRow>
              <TableHead>{auditT("invoice")}</TableHead>
              <TableHead>{auditT("kind")}</TableHead>
              <TableHead>{auditT("status")}</TableHead>
              <TableHead>{auditT("tenantestaurantranch")}</TableHead>
              <TableHead>{auditT("linkedd")}</TableHead>
              <TableHead>{auditT("period")}</TableHead>
              <TableHead className="text-right">
                {auditT("totaleceived")}
              </TableHead>
              <TableHead>{auditT("activity")}</TableHead>
              <TableHead>{auditT("document")}</TableHead>
              <TableHead>{auditT("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={10} className="h-48 text-center">
                  <div className="flex items-center justify-center gap-2 text-gray-500">
                    <Loader2 className="size-5 animate-spin" />
                    {auditT("loadingeneratednvoices")}
                  </div>
                </TableCell>
              </TableRow>
            ) : generatedInvoicesQuery.isError ? (
              <TableRow>
                <TableCell colSpan={10} className="h-56 text-center">
                  <div
                    role="alert"
                    className="mx-auto flex max-w-sm flex-col items-center gap-3 text-gray-600"
                  >
                    <p className="font-semibold text-dark">
                      {historyT("loadFailed")}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void generatedInvoicesQuery.refetch()}
                    >
                      {historyT("retry")}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : invoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="h-56 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-gray-500">
                    <div className="flex size-12 items-center justify-center rounded-full bg-[#F1F5F9] text-gray-500">
                      <FileText className="size-6" />
                    </div>
                    <div>
                      <p className="font-semibold text-dark">
                        {auditT("noeneratednvoicesound")}
                      </p>
                      <p className="text-sm">
                        {auditT("tryhangingheindtatusateangerestaurantilter")}
                      </p>
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              invoices.map((invoice) => {
                const linkedId = getLinkedId(invoice, auditT);
                const lastSentAt =
                  invoice.lastSent?.at ||
                  invoice.lastSent?.sentAt ||
                  invoice.lastSentAt;
                const lastSentEmail =
                  invoice.lastSent?.email ||
                  invoice.lastSent?.to ||
                  invoice.lastSentEmail;
                const totalAmount = invoice.totalAmount ?? invoice.amount;
                const documentType =
                  invoice.documentType || invoice.mimeType || "PDF";

                return (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      <div className="font-semibold text-dark">
                        {invoice.invoiceNumber || invoice.id}
                      </div>
                      <div className="text-xs text-gray-500">
                        {historyT("generatedAt", {
                          date: formatDate(
                            invoice.generatedAt || invoice.createdAt,
                            locale,
                          ),
                        })}
                      </div>
                    </TableCell>
                    <TableCell>{dtoLabel(invoice.kind)}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          "border",
                          getStatusClassName(invoice.status),
                        )}
                      >
                        {dtoLabel(invoice.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[260px] space-y-1 text-sm">
                        <div>
                          {historyT("tenantName", {
                            name: getSnapshotName(invoice, "tenant"),
                          })}
                        </div>
                        <div>
                          {historyT("restaurantName", {
                            name: getSnapshotName(invoice, "restaurant"),
                          })}
                        </div>
                        <div>
                          {historyT("branchName", {
                            name: getSnapshotName(invoice, "branch"),
                          })}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {linkedId ? (
                        <div>
                          <div className="text-xs text-gray-500">
                            {linkedId.label}
                          </div>
                          <div className="max-w-[160px] truncate font-medium text-dark">
                            {linkedId.value}
                          </div>
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {formatPeriodDate(
                          getPeriodStart(invoice) ?? "",
                          locale,
                        ) ?? "-"}{" — "}{
                          formatPeriodDate(
                            getPeriodEnd(invoice) ?? "",
                            locale,
                          ) ?? "-"
                        }
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-dark">
                      <div>
                        {formatMoney(
                          numericValue(totalAmount),
                          invoice.currency || "EUR",
                        )}
                      </div>
                      {invoice.kind === "WEEKLY_PAYOUT" ? (
                        <div className="text-xs font-normal text-gray-500">
                          {auditT("restauranteceived")}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 text-sm">
                        <div>
                          {historyT("activity", {
                            sent: numericValue(invoice.sentCount),
                            downloaded: numericValue(
                              invoice.downloadCount ?? invoice.downloadsCount,
                            ),
                          })}
                        </div>
                        <div className="text-xs text-gray-500">
                          {lastSentEmail
                            ? historyT("lastSentTo", {
                                date: formatDateTime(lastSentAt, locale),
                                email: lastSentEmail,
                              })
                            : historyT("lastSent", {
                                date: formatDateTime(lastSentAt, locale),
                              })}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {documentType.toUpperCase() === "PDF"
                        ? "PDF"
                        : historyT("unknownValue")}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={viewingInvoiceId === invoice.id}
                          onClick={() => void handleViewInvoice(invoice)}
                        >
                          {viewingInvoiceId === invoice.id ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                          {auditT("view")}
                        </Button>
                        {invoice.status === "CANCELLED" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={recreateInvoice.isPending}
                            onClick={() => recreateInvoice.mutate(invoice.id)}
                          >
                            {recreateInvoice.isPending &&
                            recreateInvoice.variables === invoice.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : null}
                            {auditT("regenerate")}
                          </Button>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={resendInvoice.isPending}
                              onClick={() => resendInvoice.mutate(invoice.id)}
                            >
                              {resendInvoice.isPending &&
                              resendInvoice.variables === invoice.id ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <Mail className="size-4" />
                              )}
                              {auditT("resend")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={cancelInvoice.isPending}
                              onClick={() => cancelInvoice.mutate(invoice.id)}
                            >
                              {cancelInvoice.isPending &&
                              cancelInvoice.variables === invoice.id ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : null}
                              {auditT("cancel")}
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        <DataPagination
          summary={historyT("pageSummary", {
            page,
            totalPages: Math.max(1, totalPages),
            total,
          })}
          previousLabel={historyT("previous")}
          nextLabel={historyT("next")}
          page={page}
          totalPages={Math.max(1, totalPages)}
          hasNextPage={hasMore}
          isLoading={isLoading}
          isError={generatedInvoicesQuery.isError}
          onPrevious={() => setPage((current) => Math.max(1, current - 1))}
          onNext={() =>
            setPage((current) => Math.min(Math.max(1, totalPages), current + 1))
          }
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
