export type BuyerProductAction = 'addToCart' | 'saveToWishlist';
type PendingProductAction = { productId: string; action: BuyerProductAction; createdAt: number };

const pendingActionKey = 'bodhimart.pending-product-action';

export function queueBuyerProductAction(productId: string, action: BuyerProductAction) {
  const pendingAction: PendingProductAction = { productId, action, createdAt: Date.now() };
  sessionStorage.setItem(pendingActionKey, JSON.stringify(pendingAction));
}

export function takeBuyerProductAction(productId: string) {
  const storedAction = sessionStorage.getItem(pendingActionKey);
  if (!storedAction) return null;
  const pendingAction = JSON.parse(storedAction) as PendingProductAction | null;
  if (pendingAction?.productId !== productId) return null;
  sessionStorage.removeItem(pendingActionKey);
  return Date.now() - pendingAction.createdAt <= 30 * 60 * 1000 ? pendingAction : null;
}
