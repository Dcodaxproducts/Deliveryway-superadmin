import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  cancelOrder,
  getOrders,
  getOrder,
  getOrderTrend,
  GetOrdersParams,
  refundOrderPayment,
  uncancelOrder,
} from "@/services/order";


export const useGetOrders = (params?: GetOrdersParams) => {
  return useQuery({
    queryKey: [
      "orders",
      params?.page,
      params?.limit,
      params?.search,
      params?.sortBy,
      params?.sortOrder,
      params?.restaurantId,
      params?.branchId,
      params?.status,
      params?.orderType,
      params?.kind,
    ],
    queryFn: () => getOrders(params),
  });
};

export const useGetOrder = (id: string) => {
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id),
  });
};

export const useCancelOrder = (orderId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => cancelOrder(orderId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      toast.success(toasts("orderCancelled"));
    },
    onError: () => toast.error(toasts("orderCancelFailed")),
  });
};

export const useUncancelOrder = (orderId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => uncancelOrder(orderId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      toast.success(toasts("orderUncancelled"));
    },
    onError: () => toast.error(toasts("orderUncancelFailed")),
  });
};

export const useRefundOrderPayment = (orderId?: string | null) => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (paymentId: string) => refundOrderPayment(paymentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      toast.success(toasts("paymentRefunded"));
    },
    onError: () => toast.error(toasts("paymentRefundFailed")),
  });
};


export const useGetOrderTrend = (params: {
  restaurantId: string;
  range: "daily" | "weekly" | "monthly";
}) => {
  return useQuery({
    queryKey: ["order-trend", params.restaurantId, params.range],
    queryFn: () => getOrderTrend(params),
    enabled: !!params.restaurantId && !!params.range,
  });
};
