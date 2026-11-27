"use client";


import { useTranslations } from "next-intl";
import { useState } from "react";
import { Check, Loader2, RefreshCw, Send, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Switch } from "@/components/ui/switch";
import {
  useApprovePayoutProviderRequest,
  useConfigurePayoutProvider,
  useCreateProviderPayout,
  usePayoutProviderSettings,
  useRejectPayoutProviderRequest,
  useSetPayoutProviderEnabled,
} from "@/hooks/usePayoutProviders";
import type { PayoutProvider } from "@/services/payoutProviders";

const providerStatusKey = (status: string) => {
  const keys: Record<string, string> = {
    REQUESTED: "requested",
    APPROVED: "approved",
    REJECTED: "rejected",
  };
  return keys[status] ?? "unknown";
};

const publicDetailKey = (key: string) => {
  const keys: Record<string, string> = {
    environment: "environment",
    accountId: "accountId",
    payoutEmail: "payoutEmail",
    credentialsConfigured: "credentialsConfigured",
  };
  return keys[key] ?? "unknown";
};

export function PayoutProviderPanel({
  restaurantId,
}: {
  restaurantId: string;
}) {
  const auditT = useTranslations("localizationAudit");
  const statusT = useTranslations("statusLabels");
  const settings = usePayoutProviderSettings(restaurantId);
  const approve = useApprovePayoutProviderRequest(restaurantId);
  const reject = useRejectPayoutProviderRequest(restaurantId);
  const configure = useConfigurePayoutProvider(restaurantId);
  const setProviderEnabled = useSetPayoutProviderEnabled(restaurantId);
  const payout = useCreateProviderPayout(restaurantId);
  const [reviewNote, setReviewNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [provider, setProvider] = useState<PayoutProvider>("STRIPE");
  const [stripeAccountId, setStripeAccountId] = useState("");
  const [paypalClientId, setPaypalClientId] = useState("");
  const [paypalClientSecret, setPaypalClientSecret] = useState("");
  const [paypalRecipientEmail, setPaypalRecipientEmail] = useState("");
  const [paypalEnvironment, setPaypalEnvironment] = useState<
    "SANDBOX" | "LIVE"
  >("LIVE");
  const [configurationNote, setConfigurationNote] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [description, setDescription] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const enabledProviders =
    settings.data?.configurations.filter((item) => item.enabled) ?? [];
  const parsedAmount = Number(amount);
  const selectedProviderEnabled = enabledProviders.some(
    (item) => item.provider === provider,
  );
  const canSaveConfiguration =
    !configure.isPending &&
    (provider === "STRIPE"
      ? stripeAccountId.trim().startsWith("acct_")
      : paypalClientId.trim().length > 0 &&
        paypalClientSecret.length > 0 &&
        paypalRecipientEmail.trim().length > 0);

  const saveConfiguration = () => {
    if (!canSaveConfiguration) return;

    configure.mutate(
      provider === "STRIPE"
        ? {
            provider,
            stripeAccountId: stripeAccountId.trim(),
            note: configurationNote.trim() || undefined,
          }
        : {
            provider,
            paypalClientId: paypalClientId.trim(),
            paypalClientSecret,
            paypalRecipientEmail: paypalRecipientEmail.trim(),
            paypalEnvironment,
            note: configurationNote.trim() || undefined,
          },
      {
        onSuccess: () => {
          setPaypalClientSecret("");
          setConfigurationNote("");
        },
      },
    );
  };

  const submitPayout = () => {
    if (
      !selectedProviderEnabled ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      return;
    }
    const key = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(key);
    payout.mutate(
      {
        provider,
        amount: parsedAmount,
        currency: currency.trim().toUpperCase(),
        idempotencyKey: key,
        description: description.trim() || undefined,
      },
      {
        onSuccess: () => {
          setAmount("");
          setDescription("");
          setIdempotencyKey("");
        },
      },
    );
  };

  return (
    <section className="mt-5 space-y-5 rounded-[14px] border border-[#e9eaee] bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-dark">
            {auditT("stripeaypalayoutroviders")}</h3>
          <p className="mt-1 text-sm text-gray">
            {auditT("configureachestaurantayoutrovidererehenransferalletunds")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => settings.refetch()}
          disabled={settings.isFetching}
        >
          {settings.isFetching ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 size-4" />
          )}
          {auditT("refresh")}</Button>
      </div>

      <div className="space-y-3 rounded-[10px] border border-[#e9eaee] p-4">
        <div>
          <h4 className="text-sm font-semibold text-dark">
            {auditT("restaurantayoutredentials")}</h4>
          <p className="mt-1 text-xs text-gray">
            {auditT("savingeplacesheelectedrovideronfigurationorhisestaurant")}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-dark">
            {auditT("provider")}<select
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              value={provider}
              onChange={(event) =>
                setProvider(event.target.value as PayoutProvider)
              }
            >
              <option value="STRIPE">Stripe Connect</option>
              <option value="PAYPAL">PayPal Payouts</option>
            </select>
          </label>
          {provider === "STRIPE" ? (
            <label className="space-y-1 text-xs font-medium text-dark">
              {auditT("connectedccountd")}<Input
                value={stripeAccountId}
                onChange={(event) => setStripeAccountId(event.target.value)}
                placeholder="acct_..."
                autoComplete="off"
              />
            </label>
          ) : (
            <>
              <label className="space-y-1 text-xs font-medium text-dark">
                {auditT("paypallientd")}<Input
                  value={paypalClientId}
                  onChange={(event) => setPaypalClientId(event.target.value)}
                  placeholder={auditT("paypalestpplientd")}
                  autoComplete="off"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-dark">
                {auditT("paypallientecret")}<PasswordInput
                  value={paypalClientSecret}
                  onChange={(event) =>
                    setPaypalClientSecret(event.target.value)
                  }
                  placeholder={auditT("entereplacementecret")}
                  autoComplete="new-password"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-dark">
                {auditT("payoutecipientmail")}<Input
                  type="email"
                  value={paypalRecipientEmail}
                  onChange={(event) =>
                    setPaypalRecipientEmail(event.target.value)
                  }
                  placeholder="payments@restaurant.de"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-dark">
                {auditT("environment")}<select
                  className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                  value={paypalEnvironment}
                  onChange={(event) =>
                    setPaypalEnvironment(
                      event.target.value as "SANDBOX" | "LIVE",
                    )
                  }
                >
                  <option value="LIVE">{auditT("live")}</option>
                  <option value="SANDBOX">{auditT("sandbox")}</option>
                </select>
              </label>
            </>
          )}
          <label className="space-y-1 text-xs font-medium text-dark md:col-span-2">
            {auditT("configurationote")}<Input
              value={configurationNote}
              onChange={(event) => setConfigurationNote(event.target.value)}
              placeholder={auditT("optionalnternalote")}
            />
          </label>
        </div>
        <Button
          type="button"
          onClick={saveConfiguration}
          disabled={!canSaveConfiguration}
        >
          {configure.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Check className="mr-2 size-4" />
          )}
          {auditT("savenablerovider")}</Button>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-dark">
          {auditT("configurationequests")}</h4>
        {settings.data?.requests.length ? (
          settings.data.requests.map((request) => (
            <div
              key={request.provider}
              className="space-y-3 rounded-[10px] border border-[#e9eaee] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-dark">
                    {statusT(request.provider === "STRIPE" ? "providerStripe" : "providerPaypal")}
                  </p>
                  <p className="text-xs text-gray">
                    {auditT("status2")}
                    {statusT(providerStatusKey(request.status))}{" "}
                    {auditT("redentialsubmitted")}{" "}
                    {statusT(request.credentialsSubmitted ? "yes" : "no")}
                  </p>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-dark">
                  {statusT(providerStatusKey(request.status))}
                </span>
              </div>
              <p className="break-all text-xs text-gray">
                {Object.entries(request.publicDetails)
                  .map(([key, value]) =>
                    `${statusT(publicDetailKey(key))}: ${String(value)}`,
                  )
                  .join(" · ")}
              </p>
              {request.note ? (
                <p className="text-xs text-gray">{auditT("ownerote")}{request.note}</p>
              ) : null}
              {request.status === "REQUESTED" ? (
                <>
                  <Input
                    value={reviewNote}
                    onChange={(event) => setReviewNote(event.target.value)}
                    placeholder={auditT("approvaloteptional")}
                  />
                  <Input
                    value={rejectionReason}
                    onChange={(event) => setRejectionReason(event.target.value)}
                    placeholder={auditT("rejectioneason")}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      onClick={() =>
                        approve.mutate({
                          provider: request.provider,
                          note: reviewNote.trim() || undefined,
                        })
                      }
                      disabled={approve.isPending || reject.isPending}
                    >
                      <Check className="mr-2 size-4" />
                      {auditT("approvectivate")}</Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        reject.mutate({
                          provider: request.provider,
                          reason: rejectionReason.trim(),
                        })
                      }
                      disabled={
                        !rejectionReason.trim() ||
                        approve.isPending ||
                        reject.isPending
                      }
                    >
                      <X className="mr-2 size-4" />
                      {auditT("reject")}</Button>
                  </div>
                </>
              ) : null}
            </div>
          ))
        ) : (
          <p className="rounded-[10px] bg-gray-50 px-3 py-3 text-sm text-gray">
            {auditT("notriperaypalonfigurationequestsubmitted")}</p>
        )}
      </div>

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-dark">
            {auditT("approvedroviderctivation")}</h4>
          <p className="mt-1 text-xs text-gray">
            {auditT("enablerisableachpprovedatewayorhisestaurantisabledrovid")}</p>
        </div>
        {settings.data?.configurations.length ? (
          settings.data.configurations.map((configuration) => (
            <div
              key={configuration.provider}
              className="flex items-center justify-between gap-4 rounded-[10px] border border-[#e9eaee] p-3"
            >
              <div>
                <p className="font-semibold text-dark">
                  {configuration.provider === "PAYPAL" ? "PayPal" : "Stripe"}
                </p>
                <p className="text-xs text-gray">
                  {auditT("credentialsonfigured")}{" "}
                  {statusT(configuration.credentialsConfigured ? "yes" : "no")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-gray">
                  {statusT(configuration.enabled ? "enabled" : "disabled")}
                </span>
                <Switch
                  checked={configuration.enabled}
                  onCheckedChange={(enabled) =>
                    setProviderEnabled.mutate({
                      provider: configuration.provider,
                      enabled,
                    })
                  }
                  disabled={setProviderEnabled.isPending}
                  aria-label={statusT(
                    configuration.enabled
                      ? "disableProviderPayouts"
                      : "enableProviderPayouts",
                    { provider: statusT(configuration.provider === "PAYPAL" ? "providerPaypal" : "providerStripe") },
                  )}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-[10px] bg-gray-50 px-3 py-3 text-sm text-gray">
            {auditT("approvetriperaypalequesteforenablingt")}</p>
        )}
      </div>

      <div className="space-y-3 rounded-[10px] bg-gray-50 p-4">
        <div>
          <h4 className="text-sm font-semibold text-dark">
            {auditT("automatedroviderayout")}</h4>
          <p className="mt-1 text-xs text-gray">
            {auditT("thealletsebitednlyftertriperaypalonfirmsheransferetryin")}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-dark">
            {auditT("provider")}<select
              className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
              value={provider}
              onChange={(event) =>
                setProvider(event.target.value as PayoutProvider)
              }
            >
              <option value="STRIPE">Stripe</option>
              <option value="PAYPAL">PayPal</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-dark">
            {auditT("amount")}<Input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="500.00"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-dark">
            {auditT("currency")}<Input
              value={currency}
              onChange={(event) =>
                setCurrency(event.target.value.toUpperCase())
              }
              placeholder="EUR"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-dark">
            {auditT("description")}<Input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={auditT("restaurantayout")}
            />
          </label>
        </div>
        <Button
          type="button"
          onClick={submitPayout}
          disabled={
            !selectedProviderEnabled ||
            !Number.isFinite(parsedAmount) ||
            parsedAmount <= 0 ||
            payout.isPending
          }
        >
          {payout.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Send className="mr-2 size-4" />
          )}
          {auditT("transferebitallet")}</Button>
        {!selectedProviderEnabled ? (
          <p className="text-xs text-amber-700">
            {provider} {auditT("isotpprovedorhisestaurant")}</p>
        ) : null}
      </div>
    </section>
  );
}
