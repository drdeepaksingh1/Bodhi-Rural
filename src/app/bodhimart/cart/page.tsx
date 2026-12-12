"use client";

import { buyerCartChanged } from "../cart-events";

import { Copy } from '../language';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Package } from 'lucide-react';
import { createClient } from "../../../lib/supabase/client";

type Product = {
  id: string;
  product_id: string;
  name: string;
  image_url: string | null;
  brand: string | null;
  unit: string | null;
  mrp: number;
  selling_price: number;
  minimum_order_quantity: number;
  maximum_order_quantity: number | null;
  delivery_available: boolean;
  status: string;
};

type CartItem = {
  id: string;
  cart_id: string;
  product_id: string;
  quantity: number;
  price_snapshot: number;
  created_at: string;
  updated_at: string;
};

type CartLine = CartItem & {
  product: Product | null;
  availableStock: number;
};

type Inventory = {
  product_id: string;
  available_quantity: number;
};

function CartThumbnail({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative flex size-[68px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-green-100 bg-[#f5f8f3] sm:size-24">
      <Package size={24} className="text-[#5e7766]" aria-hidden="true" />
      {src && !failed && (
        <Image src={src} alt="" width={96} height={96} unoptimized
          className="absolute inset-0 size-full bg-white object-contain p-1" onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export default function BodhiMartCartPage() {
  const supabase = useMemo(() => createClient(), []);

  const [cartId, setCartId] = useState<string | null>(null);
  const [items, setItems] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const cartMutation = useRef(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  const loadCart = useCallback(async () => {

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Please login to view your shopping cart.");
        setLoading(false);
        return;
      }

      setUserEmail(user.email || "");

      let { data: cart, error: cartError } = await supabase
        .from("marketplace_carts")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cartError) {
        throw cartError;
      }

      if (!cart) {
        const { data: newCart, error: createCartError } =
          await supabase
            .from("marketplace_carts")
            .insert({
              user_id: user.id,
            })
            .select("id")
            .single();

        if (createCartError) {
          throw createCartError;
        }

        cart = newCart;
      }

      setCartId(cart.id);

      const { data: cartItems, error: itemsError } =
        await supabase
          .from("marketplace_cart_items")
          .select("*")
          .eq("cart_id", cart.id)
          .order("created_at", { ascending: true });

      if (itemsError) {
        throw itemsError;
      }

      const rawItems = (cartItems || []) as CartItem[];

      if (rawItems.length === 0) {
        setItems([]);
        setLoading(false);
        return;
      }

      const productIds = rawItems.map(
        (item) => item.product_id
      );

      const { data: products, error: productsError } =
        await supabase
          .from("marketplace_products")
          .select(
            "id, product_id, name, image_url, brand, unit, mrp, selling_price, minimum_order_quantity, maximum_order_quantity, delivery_available, status"
          )
          .in("id", productIds);

      if (productsError) {
        throw productsError;
      }

      const { data: inventory, error: inventoryError } =
        await supabase
          .from("marketplace_public_inventory")
          .select("product_id, available_quantity")
          .in("product_id", productIds);

      if (inventoryError) {
        throw inventoryError;
      }

      const productMap: Record<string, Product> = {};

      for (const product of (products || []) as Product[]) {
        productMap[product.id] = product;
      }

      const refreshedItems = await Promise.all(
        rawItems.map(async (item) => {
          const product = productMap[item.product_id];
          const currentPrice = Number(product?.selling_price);

          if (
            product &&
            Number.isFinite(currentPrice) &&
            currentPrice !== Number(item.price_snapshot)
          ) {
            const { error: priceUpdateError } = await supabase
              .from("marketplace_cart_items")
              .update({
                price_snapshot: currentPrice,
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.id);

            if (priceUpdateError) {
              throw priceUpdateError;
            }

            return { ...item, price_snapshot: currentPrice };
          }

          return item;
        })
      );

      const inventoryMap: Record<string, Inventory> = {};

      for (const stock of (inventory || []) as Inventory[]) {
        inventoryMap[stock.product_id] = stock;
      }

      const lines: CartLine[] = refreshedItems.map((item) => {
        const stock = inventoryMap[item.product_id];

        const availableStock = stock
          ? Math.max(0, Number(stock.available_quantity || 0))
          : 0;

        return {
          ...item,
          product: productMap[item.product_id] || null,
          availableStock,
        };
      });

      setItems(lines);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message || "Unable to load your shopping cart."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCart();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCart]);

  async function updateQuantity(
    item: CartLine,
    newQuantity: number
  ) {
    if (cartMutation.current) return;
    if (newQuantity < 1) {
      await removeItem(item);
      return;
    }

    const minimumQuantity = Math.max(
      1,
      Number(item.product?.minimum_order_quantity) || 1
    );
    const maximumQuantity = Math.min(
      item.availableStock,
      item.product?.maximum_order_quantity
        ? Number(item.product.maximum_order_quantity)
        : item.availableStock
    );

    if (newQuantity < minimumQuantity) {
      alert(
        `Minimum order quantity is ${minimumQuantity} unit${
          minimumQuantity === 1 ? "" : "s"
        }.`
      );
      return;
    }

    if (newQuantity > maximumQuantity) {
      alert(
        `Maximum order quantity is ${maximumQuantity} unit${
          maximumQuantity === 1 ? "" : "s"
        }.`
      );
      return;
    }

    cartMutation.current = true;
    setUpdating(item.id);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("marketplace_cart_items")
        .update({
          quantity: newQuantity,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);

      if (updateError) {
        throw updateError;
      }

      setItems((current) =>
        current.map((currentItem) =>
          currentItem.id === item.id
            ? {
                ...currentItem,
                quantity: newQuantity,
              }
            : currentItem
        )
      );
      window.dispatchEvent(new Event(buyerCartChanged));
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message || "Unable to update cart quantity."
      );
    } finally {
      cartMutation.current = false;
      setUpdating(null);
    }
  }

  async function removeItem(item: CartLine, saveForLater = false) {
    if (cartMutation.current) return;
    cartMutation.current = true;
    setUpdating(item.id);
    setError("");
    setSavedMessage(false);

    try {
      if (saveForLater) {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error("Sign in again to save this product.");
        const { error: saveError } = await supabase.from("marketplace_wishlist_items")
          .insert({ user_id: user.id, product_id: item.product_id });
        if (saveError && saveError.code !== "23505") throw new Error("Could not save the product. It is still in your cart.");
      }
      const { error: deleteError } = await supabase
        .from("marketplace_cart_items")
        .delete()
        .eq("id", item.id)
        .eq("cart_id", item.cart_id);

      if (deleteError) {
        throw new Error(saveForLater
          ? "The product is saved. Try again to remove it from your cart."
          : "Unable to remove the product. Try again.");
      }

      setItems((current) =>
        current.filter(
          (currentItem) => currentItem.id !== item.id
        )
      );
      window.dispatchEvent(new Event(buyerCartChanged));
      setSavedMessage(saveForLater);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message || "Unable to remove item."
      );
    } finally {
      cartMutation.current = false;
      setUpdating(null);
    }
  }

  const subtotal = useMemo(() => {
    return items.reduce(
      (total, item) =>
        total +
        Number(item.price_snapshot || 0) *
          Number(item.quantity || 0),
      0
    );
  }, [items]);

  const totalItems = useMemo(() => {
    return items.reduce(
      (total, item) =>
        total + Number(item.quantity || 0),
      0
    );
  }, [items]);

  const mrpTotal = useMemo(() => {
    return items.reduce(
      (total, item) =>
        total +
        Number(item.product?.mrp || item.price_snapshot || 0) *
          Number(item.quantity || 0),
      0
    );
  }, [items]);

  const savings = Math.max(0, mrpTotal - subtotal);

  function formatPrice(value: number) {
    return `₹${Number(value || 0).toLocaleString(
      "en-IN",
      {
        maximumFractionDigits: 2,
      }
    )}`;
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-12">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-green-700" />

            <p className="text-gray-600">
              Loading your cart...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error && !cartId) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-12">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <div className="text-5xl">🛒</div>

            <h1 className="mt-4 text-2xl font-bold text-gray-900">
              <Copy en="BodhiMart Cart" hi="BodhiMart की टोकरी" />
            </h1>

            <p className="mt-3 text-red-600">
              {error}
            </p>

            <Link
              href={`/login?account=buyer&redirect=${encodeURIComponent("/bodhimart/cart")}`}
              className="mt-6 inline-block rounded-xl bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800"
            >
              <Copy en="Login" hi="लॉग इन करें" />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">
            BODHI MART
          </p>

          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-3xl font-bold text-gray-900"><Copy en="Shopping Cart" hi="खरीदारी की टोकरी" /></h1>
            <Link href="/bodhimart/wishlist" className="rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800">
              <Copy en="Saved for later" hi="बाद के लिए सहेजे गए" />
            </Link>
          </div>

          {userEmail && (
            <p className="mt-2 text-sm text-gray-500">
              Cart for {userEmail}
            </p>
          )}
        </div>

        {/* Error */}
        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {savedMessage && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">
          <Copy en="Moved to Saved for later." hi="बाद के लिए सहेजा गया।" />{' '}
          <Link className="underline" href="/bodhimart/wishlist"><Copy en="View saved items" hi="सहेजे गए सामान देखें" /></Link>
        </p>}

        {/* Empty Cart */}
        {items.length === 0 ? (
          <div className="rounded-2xl bg-white p-12 text-center shadow-sm">
            <div className="text-6xl">🛒</div>

            <h2 className="mt-5 text-2xl font-bold text-gray-900">
              <Copy en="Your cart is empty" hi="आपकी टोकरी खाली है" />
            </h2>

            <p className="mt-2 text-gray-500">
              Browse BodhiMart and add products to your cart.
            </p>

            <Link
              href="/bodhimart/products"
              className="mt-7 inline-block rounded-xl bg-green-700 px-7 py-3 font-semibold text-white hover:bg-green-800"
            >
              <Copy en="Continue Shopping" hi="खरीदारी जारी रखें" />
            </Link>
          </div>
        ) : (
          <div className="gap-4 [display:grid] lg:grid-cols-3 lg:gap-6">
            {/* Cart Items */}
            <div className="space-y-4 lg:col-span-2">
              {items.map((item) => {
                const product = item.product;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4"
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      <CartThumbnail key={product?.image_url ?? item.id} src={product?.image_url ?? null} />

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                          <div>
                            <h2 className="text-lg font-bold text-gray-900">
                              {product?.name ||
                                "Product unavailable"}
                            </h2>

                            {product?.brand && (
                              <p className="mt-1 text-sm text-gray-500">
                                Brand: {product.brand}
                              </p>
                            )}

                            {product?.unit && (
                              <p className="text-sm text-gray-500">
                                Unit: {product.unit}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-gray-400">
                              Product ID:{" "}
                              {product?.product_id ||
                                item.product_id}
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-xl font-bold text-green-800">
                              {formatPrice(
                                Number(
                                  item.price_snapshot
                                )
                              )}
                            </p>

                            {product &&
                              product.mrp >
                                item.price_snapshot && (
                                <p className="text-sm text-gray-400 line-through">
                                  {formatPrice(
                                    product.mrp
                                  )}
                                </p>
                              )}
                          </div>
                        </div>

                        {/* Stock warning */}
                        {item.availableStock <= 0 ? (
                          <p className="mt-3 text-sm font-semibold text-red-600">
                            <Copy en="Currently out of stock" hi="अभी स्टॉक में नहीं है" />
                          </p>
                        ) : item.quantity >
                          item.availableStock ? (
                          <p className="mt-3 text-sm font-semibold text-orange-600">
                            Only{" "}
                            {item.availableStock} available
                          </p>
                        ) : (
                          <p className="mt-3 text-sm text-green-600">
                            {item.availableStock} available
                          </p>
                        )}

                        {/* Controls */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center overflow-hidden rounded-lg border border-gray-300">
                            <button
                              disabled={
                                updating === item.id ||
                                item.quantity <=
                                  Math.max(
                                    1,
                                    Number(
                                      item.product?.minimum_order_quantity
                                    ) || 1
                                  )
                              }
                              onClick={() =>
                                updateQuantity(
                                  item,
                                  item.quantity - 1
                                )
                              }
                              className="px-4 py-2 text-lg font-semibold hover:bg-gray-100 disabled:opacity-50"
                            >
                              <span aria-hidden="true">−</span><span className="sr-only"><Copy en="Decrease quantity" hi="मात्रा घटाएँ" /></span>
                            </button>

                            <span className="min-w-[50px] border-x border-gray-300 px-4 py-2 text-center font-semibold">
                              {item.quantity}
                            </span>

                            <button
                              disabled={
                                updating === item.id ||
                                item.quantity >=
                                  Math.min(
                                    item.availableStock,
                                    item.product?.maximum_order_quantity
                                      ? Number(
                                          item.product.maximum_order_quantity
                                        )
                                      : item.availableStock
                                  )
                              }
                              onClick={() =>
                                updateQuantity(
                                  item,
                                  item.quantity + 1
                                )
                              }
                              className="px-4 py-2 text-lg font-semibold hover:bg-gray-100 disabled:opacity-50"
                            >
                              <span aria-hidden="true">+</span><span className="sr-only"><Copy en="Increase quantity" hi="मात्रा बढ़ाएँ" /></span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            <button type="button" disabled={updating !== null}
                              onClick={() => void removeItem(item, true)}
                              className="min-h-10 text-sm font-semibold text-green-800 hover:underline disabled:opacity-50">
                              <Copy en="Save for later" hi="बाद के लिए सहेजें" />
                            </button>
                          <button
                            disabled={
                              updating === item.id
                            }
                            onClick={() =>
                              removeItem(item)
                            }
                            className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            <Copy en="Remove" hi="हटाएँ" />
                          </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <Link
                href="/bodhimart/products"
                className="inline-block rounded-xl border border-green-700 px-5 py-3 font-semibold text-green-700 hover:bg-green-50"
              >
                ← Continue Shopping
              </Link>
            </div>

            {/* Summary */}
            <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-6 shadow-sm lg:sticky lg:top-20">
              <h2 className="text-xl font-bold text-gray-900">
                <Copy en="Order Summary" hi="ऑर्डर का सारांश" />
              </h2>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">
                    <Copy en="Items" hi="सामान" />
                  </span>

                  <span className="font-medium">
                    {totalItems}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-600">
                    <Copy en="MRP Total" hi="कुल एमआरपी" />
                  </span>

                  <span>
                    {formatPrice(mrpTotal)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-600">
                    <Copy en="Product Discount" hi="उत्पाद पर छूट" />
                  </span>

                  <span className="font-medium text-green-600">
                    − {formatPrice(savings)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-gray-600">
                    <Copy en="Delivery" hi="डिलीवरी" />
                  </span>

                  <span className="font-medium text-gray-500">
                    <Copy en="Calculated at checkout" hi="चेकआउट पर तय होगा" />
                  </span>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <div className="flex justify-between">
                    <span className="text-lg font-bold text-gray-900">
                      <Copy en="Subtotal" hi="उप-योग" />
                    </span>

                    <span className="text-xl font-bold text-green-800">
                      {formatPrice(subtotal)}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/bodhimart/checkout"
                className="mt-7 block w-full rounded-xl bg-green-700 px-5 py-3 text-center font-bold text-white hover:bg-green-800"
              >
                <Copy en="Proceed to Checkout" hi="चेकआउट पर जाएँ" />
              </Link>

              <p className="mt-3 text-center text-xs text-gray-500">
                <Copy en="Review your delivery address, order total and payment options at checkout." hi="चेकआउट पर डिलीवरी का पता, कुल राशि और भुगतान विकल्प देखें।" />
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
