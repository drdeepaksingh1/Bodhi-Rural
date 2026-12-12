export const sellerStages = [
  { id: 'all', en: 'All orders', hi: 'सभी ऑर्डर' },
  { id: 'accept', en: 'To accept', hi: 'स्वीकार करें' },
  { id: 'pack', en: 'To pack', hi: 'पैक करें' },
  { id: 'dispatch', en: 'Ready to hand over', hi: 'सौंपने के लिए तैयार' },
  { id: 'transit', en: 'In transit', hi: 'रास्ते में' },
  { id: 'completed', en: 'Completed', hi: 'पूरे हुए' },
  { id: 'returns', en: 'Returns', hi: 'वापसी' },
  { id: 'cancelled', en: 'Cancellations', hi: 'रद्द' },
] as const;

export type SellerStage = typeof sellerStages[number]['id'];

const stagesByStatus: Record<string, SellerStage> = {
  PLACED: 'accept', ACCEPTED: 'pack', CONFIRMED: 'pack', PROCESSING: 'pack',
  PACKED: 'dispatch', READY: 'dispatch', READY_FOR_DISPATCH: 'dispatch', READY_FOR_PICKUP: 'dispatch',
  DISPATCHED: 'transit', DELIVERED: 'completed', PICKED_UP: 'completed', COMPLETED: 'completed',
  RETURN_REQUESTED: 'returns', RETURNED: 'returns', REFUNDED: 'returns',
  CANCELLED: 'cancelled', REJECTED: 'cancelled',
};

export function sellerOrderStage(status: string, orderStatus?: string | null): SellerStage {
  const part = stagesByStatus[status];
  const order = stagesByStatus[orderStatus ?? ''];
  if (part === 'returns' || part === 'cancelled') return part;
  if (order === 'returns' || order === 'cancelled') return order;
  return part ?? 'all';
}

export function sellerStageParam(value: string | null): SellerStage {
  return sellerStages.find((stage) => stage.id === value)?.id ?? 'all';
}
