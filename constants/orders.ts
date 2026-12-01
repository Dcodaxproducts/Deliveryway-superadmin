import { StatItem } from "@/types/stats";

export const stats: StatItem[] = [
    {
        _id: "total-orders",
        titleKey: "orders.totalOrders",
        value: "12,458",
        footerType: "trend",
        trendData: { direction: "up", percentage: "12.5%", labelKey: "dashboard.vsLastPeriod" },
    },
    {
        _id: "total-revenue",
        titleKey: "orders.totalRevenue",
        value: "284.392,00 €",
        footerType: "trend",
        trendData: { direction: "up", percentage: "12.5%", labelKey: "dashboard.vsLastPeriod" },
    }
];

export const orders = [
  {
    id: "#5552375",
    date: "13.12.2025, 19:01",
    customer: "Lena Hoffmann",
    restaurant: "Musterküche Berlin",
    statusKey: "filters.orderStatusDelivered",
    amount: "27,99 €",
  },
  {
    id: "#5552375",
    date: "13.12.2025, 19:01",
    customer: "Lena Hoffmann",
    restaurant: "Musterküche Berlin",
    statusKey: "filters.orderStatusDelivered",
    amount: "27,99 €",
  },
  {
    id: "#5552375",
    date: "13.12.2025, 19:01",
    customer: "Lena Hoffmann",
    restaurant: "Musterküche Berlin",
    statusKey: "filters.orderStatusDelivered",
    amount: "27,99 €",
  },
  {
    id: "#5552375",
    date: "13.12.2025, 19:01",
    customer: "Lena Hoffmann",
    restaurant: "Musterküche Berlin",
    statusKey: "filters.orderStatusDelivered",
    amount: "27,99 €",
  },
  {
    id: "#5552375",
    date: "13.12.2025, 19:01",
    customer: "Lena Hoffmann",
    restaurant: "Musterküche Berlin",
    statusKey: "filters.orderStatusDelivered",
    amount: "27,99 €",
  },
];
