import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import {
  approvePayoutProviderRequest,
  configureGlobalPayoutProvider,
  configurePayoutProvider,
  createProviderPayout,
  getPayoutProviderSettings,
  getGlobalPayoutProviderSettings,
  rejectPayoutProviderRequest,
  setPayoutProviderEnabled,
  type PayoutProvider,
  type ConfigurePayoutProviderPayload,
  type ConfigureGlobalPayoutProviderPayload,
} from "@/services/payoutProviders";
import { payoutRequestKeys } from "@/lib/payout-request-cache";

const keys = {
  global: ["global-payout-providers"] as const,
  detail: (restaurantId?: string | null) =>
    ["restaurant-payout-providers", restaurantId ?? ""] as const,
};

export const useGlobalPayoutProviderSettings = () =>
  useQuery({
    queryKey: keys.global,
    queryFn: getGlobalPayoutProviderSettings,
  });

export const useConfigureGlobalPayoutProvider = () => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConfigureGlobalPayoutProviderPayload) =>
      configureGlobalPayoutProvider(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.global });
      toast.success(toasts("globalCheckoutCredentialsSaved"));
    },
    onError: (error: ApiError) =>
      toast.error(
        toasts("globalCheckoutCredentialsSaveFailed"),
      ),
  });
};

type ApiError = Error & { response?: { data?: { message?: string } } };

const errorMessage = (error: ApiError, fallback: string) =>
  fallback;

export const usePayoutProviderSettings = (restaurantId?: string | null) =>
  useQuery({
    queryKey: keys.detail(restaurantId),
    queryFn: () => getPayoutProviderSettings(restaurantId as string),
    enabled: Boolean(restaurantId),
  });

export const useApprovePayoutProviderRequest = (
  restaurantId?: string | null,
) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      note,
    }: {
      provider: PayoutProvider;
      note?: string;
    }) => approvePayoutProviderRequest(restaurantId as string, provider, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.detail(restaurantId) });
      toast.success(toasts("payoutProviderApproved"));
    },
    onError: (error: ApiError) =>
      toast.error(toasts("payoutProviderApproveFailed")),
  });
};

export const useRejectPayoutProviderRequest = (
  restaurantId?: string | null,
) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      reason,
    }: {
      provider: PayoutProvider;
      reason: string;
    }) => rejectPayoutProviderRequest(restaurantId as string, provider, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.detail(restaurantId) });
      toast.success(toasts("payoutProviderRejected"));
    },
    onError: (error: ApiError) =>
      toast.error(toasts("payoutProviderRejectFailed")),
  });
};

export const useSetPayoutProviderEnabled = (
  restaurantId?: string | null,
) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      enabled,
    }: {
      provider: PayoutProvider;
      enabled: boolean;
    }) =>
      setPayoutProviderEnabled(
        restaurantId as string,
        provider,
        enabled,
      ),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: keys.detail(restaurantId) });
      toast.success(toasts("payoutProviderUpdated"));
    },
    onError: (error: ApiError) =>
      toast.error(toasts("payoutProviderUpdateFailed")),
  });
};

export const useConfigurePayoutProvider = (
  restaurantId?: string | null,
) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConfigurePayoutProviderPayload) =>
      configurePayoutProvider(restaurantId as string, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: keys.detail(restaurantId) });
      toast.success(toasts("payoutCredentialsSaved"));
    },
    onError: (error: ApiError) =>
      toast.error(toasts("payoutCredentialsSaveFailed")),
  });
};

export const useCreateProviderPayout = (restaurantId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      provider: PayoutProvider;
      amount: number;
      currency: string;
      idempotencyKey: string;
      description?: string;
    }) => createProviderPayout(restaurantId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: payoutRequestKeys.wallet(restaurantId),
      });
      queryClient.invalidateQueries({
        queryKey: payoutRequestKeys.list(restaurantId),
      });
      queryClient.invalidateQueries({ queryKey: keys.detail(restaurantId) });
      toast.success(toasts("providerPayoutCompleted"));
    },
    onError: (error: ApiError) =>
      toast.error(toasts("providerPayoutFailed")),
  });
};
