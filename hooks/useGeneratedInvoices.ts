import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import {
  GeneratedInvoicesParams,
  cancelGeneratedInvoice,
  getGeneratedInvoices,
  recreateGeneratedInvoice,
  resendGeneratedInvoice,
} from "@/services/generatedInvoices";

export const generatedInvoiceKeys = {
  all: ["generated-invoices"] as const,
  lists: () => [...generatedInvoiceKeys.all, "list"] as const,
  list: (params?: GeneratedInvoicesParams) =>
    [...generatedInvoiceKeys.lists(), params] as const,
};

export const useGetGeneratedInvoices = (params?: GeneratedInvoicesParams) => {
  return useQuery({
    queryKey: generatedInvoiceKeys.list(params),
    queryFn: () => getGeneratedInvoices(params),
  });
};

export const useCancelGeneratedInvoice = () => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelGeneratedInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: generatedInvoiceKeys.lists() });
      toast.success(toasts("generatedInvoiceCancelled"));
    },
    onError: () => toast.error(toasts("generatedInvoiceCancelFailed")),
  });
};

export const useRecreateGeneratedInvoice = () => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: recreateGeneratedInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: generatedInvoiceKeys.lists() });
      toast.success(toasts("generatedInvoiceRecreated"));
    },
    onError: () => toast.error(toasts("generatedInvoiceRecreateFailed")),
  });
};

export const useResendGeneratedInvoice = () => {
  const toasts = useTranslations("toasts");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: resendGeneratedInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: generatedInvoiceKeys.lists() });
      toast.success(toasts("generatedInvoiceResent"));
    },
    onError: () => toast.error(toasts("generatedInvoiceResendFailed")),
  });
};
