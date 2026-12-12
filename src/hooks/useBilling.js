import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { checkoutPlan, getMyOrders, getOrder, getPlans, requestRefund } from "../services/billingService";
import { parentKeys } from "./useParent";
import { refreshCredit } from "./useStudio";

export const usePlans = () => useQuery({ queryKey: ["billing", "plans"], queryFn: getPlans, staleTime: 5 * 60_000 });

export const useCheckoutPlan = () => useMutation({ mutationFn: checkoutPlan });

/** Trạng thái đơn: hỏi lại mỗi 3 s khi còn chờ (tối đa ~3 phút); xong thì làm mới gói + credit. */
export const useOrder = (orderId) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["billing", "order", orderId],
    queryFn: async () => {
      const order = await getOrder(orderId);
      if (order.status !== "pending") {
        queryClient.invalidateQueries({ queryKey: parentKeys.subscription });
        refreshCredit(queryClient);
      }
      return order;
    },
    enabled: !!orderId,
    refetchInterval: (query) =>
      query.state.data?.status === "pending" && query.state.dataUpdateCount < 60 ? 3000 : false,
  });
};

/** GET /payments/orders — đơn có phí + trạng thái hoàn tiền từng mục (Đơn mua, Tủ sách, Chợ truyện dùng chung). */
export const useMyOrders = (options = {}) => useQuery({ queryKey: ["billing", "orders"], queryFn: getMyOrders, ...options });

/** Mục truyện mới nhất theo phiên bản đang giữ (currentListingId) → { item, order }. */
export const purchaseByListing = (data) => {
  const map = new Map();
  for (const o of data?.orders ?? []) {
    for (const i of o.items) {
      const key = i.currentListingId ?? i.listingId;
      if (i.itemType === "listing" && key && !map.has(key)) map.set(key, { item: i, order: o });
    }
  }
  return map;
};

export const useRequestRefund = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, reason }) => requestRefund(itemId, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["billing", "orders"] }),
  });
};
