export const FREE_DELIVERY_THRESHOLD = 499;
export function totals(items: { price: number; quantity: number }[]) {
  const paise = items.reduce(
    (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
    0,
  );
  const deliveryCharge =
    paise === 0 || paise >= FREE_DELIVERY_THRESHOLD * 100 ? 0 : 40;
  return {
    subtotal: paise / 100,
    deliveryCharge,
    total: (paise + deliveryCharge * 100) / 100,
  };
}

export const nextStatuses: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};
