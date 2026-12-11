"use client";


import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  Wallet,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataPagination } from "@/components/ui/data-pagination";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useApproveRestaurantPayoutRequest,
  useMarkRestaurantPayoutRequestPaid,
  useRejectRestaurantPayoutRequest,
  useRestaurantPayoutRequests,
  useRestaurantWallet,
} from "@/hooks/usePayoutRequests";
import { formatMoney } from "@/lib/currency";

type RestaurantPayoutPanelProps = {
  restaurantId?: string | null;
};

export function RestaurantPayoutPanel({
  restaurantId,
}: RestaurantPayoutPanelProps) {
  const auditT = useTranslations("localizationAudit");
  const statusT = useTranslations("statusLabels");
  const locale = useLocale();
  const [payoutPage, setPayoutPage] = useState(1);
  const walletQuery = useRestaurantWallet(restaurantId);
  const payoutRequestsQuery = useRestaurantPayoutRequests(
    restaurantId,
    payoutPage,
    10,
  );
  useEffect(() => {
    if (
      payoutPage > 1 &&
      !payoutRequestsQuery.isFetching &&
      !payoutRequestsQuery.isError &&
      payoutRequestsQuery.data?.data.length === 0
    ) {
      setPayoutPage((page) => Math.max(1, page - 1));
    }
  }, [
    payoutPage,
    payoutRequestsQuery.data?.data.length,
    payoutRequestsQuery.isError,
    payoutRequestsQuery.isFetching,
  ]);
  const approveRequest = useApproveRestaurantPayoutRequest(restaurantId);
  const rejectRequest = useRejectRestaurantPayoutRequest(restaurantId);
  const markPaidRequest = useMarkRestaurantPayoutRequestPaid(restaurantId);
  const [activePaidId, setActivePaidId] = useState<string | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [paidNote, setPaidNote] = useState("");
  const currency = walletQuery.data?.currency || "PKR";

  const refresh = () => {
    walletQuery.refetch();
    payoutRequestsQuery.refetch();
  };

  const markPaid = (id: string) => {
    markPaidRequest.mutate(
      {
        id,
        payload: {
          paymentReference: paymentReference.trim() || undefined,
          note: paidNote.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setActivePaidId(null);
          setPaymentReference("");
          setPaidNote("");
        },
      },
    );
  };

  return (
    <Card className="space-y-5 rounded-[14px] border border-gray-100 p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Wallet className="size-5 text-primary" />
            <h3 className="text-lg font-semibold text-dark">
              {auditT("restaurantalletayoutequests")}</h3>
          </div>
          <p className="text-sm text-gray">
            {auditT("availableayoutshelatformeldmountinusommissionnveryucces")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={refresh}
          disabled={
            !restaurantId ||
            walletQuery.isFetching ||
            payoutRequestsQuery.isFetching
          }
          className="h-10 rounded-[10px]"
        >
          {walletQuery.isFetching || payoutRequestsQuery.isFetching ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 size-4" />
          )}
          {auditT("refresh")}</Button>
      </div>

      {walletQuery.isError ? (
        <p className="rounded-[10px] bg-red-50 px-3 py-2 text-sm text-red-600">
          {auditT("unableooadestaurantallet")}</p>
      ) : null}

      <div className="rounded-[12px] border border-gray-100 bg-gray-50/70 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <ScheduleDetail
            label={auditT("automaticPayoutCycle")}
            value={formatPayoutCycle(walletQuery.data?.payoutCycle, auditT)}
          />
          <ScheduleDetail
            label={auditT("automaticPayoutWeekday")}
            value={formatScheduleWeekday(
              walletQuery.data?.nextPayoutAt,
              locale,
              auditT("notAvailable"),
              walletQuery.data?.payoutTimezone,
            )}
          />
          <ScheduleDetail
            label={auditT("nextAutomaticPayoutRun")}
            value={formatScheduleDate(
              walletQuery.data?.nextPayoutAt,
              locale,
              auditT("notAvailable"),
              walletQuery.data?.payoutTimezone,
            )}
          />
        </div>
        <p className="mt-3 text-xs leading-5 text-gray">
          {auditT("manualPayoutOffCycleHelp")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          icon={<Wallet className="size-4" />}
          label={auditT("availablePayout")}
          value={
            walletQuery.isLoading
              ? auditT("loading")
              : formatMoney(walletQuery.data?.availablePayoutBalance, currency)
          }
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("totalSuccessfulOrderAmount")}
          value={formatMoney(walletQuery.data?.totalOrderAmount, currency)}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("platformHeldAmount")}
          value={formatMoney(
            walletQuery.data?.platformHeldAmount,
            currency,
          )}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("serviceFeeIncludingVat")}
          value={formatMoney(
            walletQuery.data?.serviceFeeAmount,
            currency,
          )}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT(
            walletQuery.data?.restaurantTransactionFeesTaxIncluded === true
              ? "restaurantPaidTransactionFeesIncludingTax"
              : walletQuery.data?.restaurantTransactionFeesTaxIncluded === false
                ? "restaurantPaidTransactionFeesExcludingTax"
                : "restaurantPaidTransactionFees",
          )}
          value={formatMoney(walletQuery.data?.restaurantTransactionFeeAmount, currency)}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("totalDeductions")}
          value={formatMoney(walletQuery.data?.totalDeductionsAmount, currency)}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("currentNet")}
          value={formatMoney(walletQuery.data?.currentNetAmount, currency)}
        />
        <SummaryCard
          icon={<Banknote className="size-4" />}
          label={auditT("reconciliationDifference")}
          value={formatMoney(walletQuery.data?.reconciliationDifferenceAmount, currency)}
        />
        <SummaryCard
          icon={<Wallet className="size-4" />}
          label={auditT("customerWalletExposure")}
          value={formatMoney(
            readAmount(walletQuery.data?.customerWalletExposure),
            currency,
          )}
        />
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-dark">{auditT("payoutequests")}</h4>
        {payoutRequestsQuery.isLoading ? (
          <div className="h-[180px] animate-pulse rounded-[10px] bg-gray-100" />
        ) : null}
        {payoutRequestsQuery.isError ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[10px] bg-red-50 px-3 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
          >
            <p>{auditT("unableooadayoutequests")}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void payoutRequestsQuery.refetch()}
            >
              {auditT("tryAgain")}
            </Button>
          </div>
        ) : null}
        {!payoutRequestsQuery.isLoading && !payoutRequestsQuery.isError ? (
          payoutRequestsQuery.data?.data.length ? (
            <div className="overflow-hidden rounded-[12px] border border-gray-100">
              {payoutRequestsQuery.data.data.map((request) => {
                const status = String(
                  request.status || "REQUESTED",
                ).toUpperCase();
                const canApproveReject = status === "REQUESTED";
                const canMarkPaid = status === "APPROVED";
                const isPaidFormOpen = activePaidId === request.id;

                return (
                  <div
                    key={request.id}
                    className="space-y-3 border-b border-gray-100 p-4 last:border-b-0"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold text-dark">
                            {formatMoney(
                              request.amount,
                              request.currency || currency,
                            )}
                          </span>
                          <StatusBadge status={status} label={statusLabel(status, statusT)} />
                        </div>
                        <p className="text-xs text-gray">
                          {formatBankDetails(
                            request.bankDetails,
                            statusT("bankDetailsUnavailable"),
                          )}
                        </p>
                        {request.note ? (
                          <p className="text-xs text-gray">
                            {auditT("note")}{request.note}
                          </p>
                        ) : null}
                        {request.paymentReference ? (
                          <p className="text-xs font-medium text-dark">
                            {auditT("reference")}{request.paymentReference}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {canApproveReject ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => approveRequest.mutate(request.id)}
                              disabled={
                                approveRequest.isPending ||
                                rejectRequest.isPending
                              }
                            >
                              <CheckCircle2 className="mr-1.5 size-4" />
                              {auditT("approve")}</Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => rejectRequest.mutate(request.id)}
                              disabled={
                                approveRequest.isPending ||
                                rejectRequest.isPending
                              }
                            >
                              <XCircle className="mr-1.5 size-4" />
                              {auditT("reject")}</Button>
                          </>
                        ) : null}
                        {canMarkPaid ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setActivePaidId(
                                isPaidFormOpen ? null : request.id,
                              )
                            }
                          >
                            <Send className="mr-1.5 size-4" />
                            {auditT("markaid")}</Button>
                        ) : null}
                      </div>
                    </div>

                    {isPaidFormOpen ? (
                      <div className="grid gap-3 rounded-[10px] bg-gray-50 p-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                        <Field
                          label={auditT("paymentReferenceLabel")}
                          htmlFor={`reference-${request.id}`}
                        >
                          <Input
                            id={`reference-${request.id}`}
                            value={paymentReference}
                            onChange={(event) =>
                              setPaymentReference(event.target.value)
                            }
                            placeholder={auditT("paymentReferencePlaceholder")}
                          />
                        </Field>
                        <Field
                          label={auditT("noteLabel")}
                          htmlFor={`note-${request.id}`}
                        >
                          <Input
                            id={`note-${request.id}`}
                            value={paidNote}
                            onChange={(event) =>
                              setPaidNote(event.target.value)
                            }
                            placeholder={auditT("transferredoankccount")}
                          />
                        </Field>
                        <Button
                          type="button"
                          onClick={() => markPaid(request.id)}
                          disabled={markPaidRequest.isPending}
                          className="h-11 rounded-[10px]"
                        >
                          {markPaidRequest.isPending ? (
                            <Loader2 className="mr-2 size-4 animate-spin" />
                          ) : null}
                          {auditT("confirmaid")}</Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-[10px] bg-gray-50 px-3 py-3 text-sm text-gray">
              {auditT("noayoutequestset")}</p>
          )
        ) : null}
        <div className="overflow-hidden rounded-[12px] border border-gray-100 bg-white shadow-sm">
          <DataPagination
            summary={auditT("paginationPage", {
              page: payoutPage,
              total: Math.max(
                1,
                payoutRequestsQuery.data?.meta.totalPages ?? 1,
              ),
            })}
            previousLabel={auditT("previous")}
            nextLabel={auditT("next")}
            page={payoutPage}
            totalPages={Math.max(1, payoutRequestsQuery.data?.meta.totalPages ?? 1)}
            hasNextPage={
              payoutPage < (payoutRequestsQuery.data?.meta.totalPages ?? 1)
            }
            isLoading={
              payoutRequestsQuery.isLoading || payoutRequestsQuery.isFetching
            }
            isError={payoutRequestsQuery.isError}
            onPrevious={() =>
              setPayoutPage((page) => Math.max(1, page - 1))
            }
            onNext={() => setPayoutPage((page) => page + 1)}
            onPageChange={setPayoutPage}
          />
        </div>
      </div>
    </Card>
  );
}

function formatPayoutCycle(
  cycle: string | null | undefined,
  text: (key: string) => string,
) {
  if (!cycle) return text("notAvailable");

  const key = cycle.toLowerCase();
  const knownCycles = new Set([
    "daily",
    "weekly",
    "biweekly",
    "monthly",
    "manual",
  ]);
  return knownCycles.has(key) ? text(`payoutCycle.${key}`) : cycle;
}

function parseScheduleDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatScheduleWeekday(
  value: string | null | undefined,
  locale: string,
  fallback: string,
  timeZone?: string | null,
) {
  const date = parseScheduleDate(value);
  return date
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        ...(timeZone ? { timeZone } : {}),
      }).format(date)
    : fallback;
}

function formatScheduleDate(
  value: string | null | undefined,
  locale: string,
  fallback: string,
  timeZone?: string | null,
) {
  const date = parseScheduleDate(value);
  return date
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        ...(timeZone ? { timeZone } : {}),
      }).format(date)
    : fallback;
}

function ScheduleDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-dark">{value}</p>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[12px] border border-gray-100 p-4">
      <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray">
        {label}
      </p>
      <p className="mt-2 text-sm font-semibold text-dark">{value}</p>
    </div>
  );
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const className =
    status === "PAID"
      ? "bg-green-100 text-green-700"
      : status === "REJECTED"
        ? "bg-red-100 text-red-700"
        : status === "APPROVED"
          ? "bg-green-100 text-green-700"
          : "bg-amber-100 text-amber-700";

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function statusLabel(
  status: string,
  translate: (key: string) => string,
) {
  const keys: Record<string, string> = {
    REQUESTED: "requested",
    APPROVED: "approved",
    REJECTED: "rejected",
    PAID: "paid",
  };
  return translate(keys[status] ?? "unknown");
}

function readAmount(record?: Record<string, unknown>) {
  const value =
    record?.totalBalance ??
    record?.balance ??
    record?.totalExposure ??
    record?.amount;
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatBankDetails(
  bankDetails: Record<string, unknown>,
  unavailableLabel: string,
) {
  const values = [
    bankDetails.bankName,
    bankDetails.accountTitle,
    bankDetails.accountNumber,
    bankDetails.iban,
  ]
    .filter(Boolean)
    .map(String);

  return values.length ? values.join(" · ") : unavailableLabel;
}
