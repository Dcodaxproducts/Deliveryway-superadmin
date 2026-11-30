import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import {
  approveRestaurantPayoutRequest,
  getRestaurantPayoutRequests,
  getRestaurantWallet,
  markRestaurantPayoutRequestPaid,
  rejectRestaurantPayoutRequest,
  type MarkRestaurantPayoutPaidPayload,
} from "@/services/payoutRequests";

export const payoutRequestKeys = {
  wallet: (restaurantId?: string | null) => ["restaurant-wallet", restaurantId ?? ""] as const,
  listPrefix: (restaurantId?: string | null) =>
    ["restaurant-payout-requests", restaurantId ?? ""] as const,
  list: (restaurantId?: string | null, page = 1, limit = 10) =>
    [...payoutRequestKeys.listPrefix(restaurantId), page, limit] as const,
};

type ApiError = Error & { response?: { data?: { message?: string } } };

const getErrorMessage = (error: ApiError, fallback: string) =>
  fallback;

export const useRestaurantWallet = (restaurantId?: string | null) =>
  useQuery({
    queryKey: payoutRequestKeys.wallet(restaurantId),
    queryFn: () => getRestaurantWallet(restaurantId as string),
    enabled: Boolean(restaurantId),
  });

export const useRestaurantPayoutRequests = (
  restaurantId?: string | null,
  page = 1,
  limit = 10,
) =>
  useQuery({
    queryKey: payoutRequestKeys.list(restaurantId, page, limit),
    queryFn: () =>
      getRestaurantPayoutRequests(restaurantId as string, page, limit),
    enabled: Boolean(restaurantId),
    placeholderData: (previousData) => previousData,
  });

export const useApproveRestaurantPayoutRequest = (restaurantId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => approveRestaurantPayoutRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: payoutRequestKeys.listPrefix(restaurantId),
      });
      toast.success(toasts("payoutRequestApproved"));
    },
    onError: (error: ApiError) => {
      toast.error(toasts("payoutRequestApproveFailed"));
    },
  });
};

export const useRejectRestaurantPayoutRequest = (restaurantId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => rejectRestaurantPayoutRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: payoutRequestKeys.listPrefix(restaurantId),
      });
      toast.success(toasts("payoutRequestRejected"));
    },
    onError: (error: ApiError) => {
      toast.error(toasts("payoutRequestRejectFailed"));
    },
  });
};

export const useMarkRestaurantPayoutRequestPaid = (restaurantId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: MarkRestaurantPayoutPaidPayload }) =>
      markRestaurantPayoutRequestPaid(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: payoutRequestKeys.wallet(restaurantId) });
      queryClient.invalidateQueries({
        queryKey: payoutRequestKeys.listPrefix(restaurantId),
      });
      toast.success(toasts("payoutRequestPaid"));
    },
    onError: (error: ApiError) => {
      toast.error(toasts("payoutRequestPaidFailed"));
    },
  });
};
