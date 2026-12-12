"use client";

import { Copy, useBodhiMartLanguage } from '../language';
import { LocateFixed, MapPin, Store, Truck, Zap } from 'lucide-react';
import { OrderPayment } from '../order-payment';
import DeliveryMap from '../DeliveryMap';
import { buyerCartChanged } from '../cart-events';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type Product = {
  id: string; product_id: string; name: string; sku: string | null; unit: string | null;
  mrp: number; selling_price: number; tax_percent: number;
  minimum_order_quantity: number; maximum_order_quantity: number | null; status: string;
};
type CartItem = { id: string; product_id: string; quantity: number; price_snapshot: number };
type Line = CartItem & { product: Product | null; availableStock: number };
type Address = {
  id: string; address_name: string | null; recipient_name: string; mobile: string;
  address_line1: string; address_line2: string | null; landmark: string | null;
  pincode: string | null; is_default: boolean;
};
type Slot = { id: string; starts_at: string; ends_at: string; fee: number; quick_minutes?: number };
type DeliveryMethod = "STANDARD" | "QUICK" | "PICKUP";
type Order = { order_id: string; order_number: string; total_amount: number; delivery_method: DeliveryMethod };
type CheckoutStep = 'delivery' | 'review' | 'payment';
type QuickQuote = { addressId: string; slots: Slot[] };
type PositionIssue = 'denied' | 'device' | 'unavailable' | 'timeout';
type LocationIssue = PositionIssue | 'inaccurate' | 'check';
const addressFields = "id, address_name, recipient_name, mobile, address_line1, address_line2, landmark, pincode, is_default";
const compactControl = { margin: '4px 0 0', padding: '8px 10px' };
const deliveryMethods = [
  { id: "STANDARD", en: "Standard", hi: "सामान्य", Icon: Truck },
  { id: "QUICK", en: "Quick delivery", hi: "त्वरित डिलीवरी", Icon: Zap },
  { id: "PICKUP", en: "Pickup", hi: "पिकअप", Icon: Store },
] as const;
const checkoutSteps = [
  { id: 'delivery', en: 'Delivery', hi: 'डिलीवरी' },
  { id: 'review', en: 'Review order', hi: 'ऑर्डर जाँचें' },
  { id: 'payment', en: 'Payment', hi: 'भुगतान' },
] as const;

function CheckoutProgress({ step }: { step: CheckoutStep }) {
  const active = checkoutSteps.findIndex(({ id }) => id === step);
  return (
    <ol aria-label="Checkout progress" className="my-4 grid grid-cols-3 gap-2 rounded-xl border border-green-100 bg-white p-2 text-center text-xs font-semibold sm:text-sm">
      {checkoutSteps.map(({ id, en, hi }, index) => (
        <li key={id} aria-current={active === index ? 'step' : undefined}
          className={'rounded-lg px-1 py-2 ' + (index === active ? 'bg-green-800 text-white' : index < active ? 'bg-green-50 text-green-900' : 'text-gray-500')}>
          {index + 1}. <Copy en={en} hi={hi} />
        </li>
      ))}
    </ol>
  );
}

function requestPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function locationFailure(error: GeolocationPositionError): Promise<PositionIssue> {
  if (error.code !== 1) return error.code === 3 ? 'timeout' : 'unavailable';
  if (/system location|operating system/i.test(error.message)) return 'device';
  try {
    const permission = await navigator.permissions?.query({ name: 'geolocation' });
    return permission?.state === 'granted' ? 'device' : 'denied';
  } catch {
    return 'denied';
  }
}

async function currentPosition(precise: boolean, allowFallback = false): Promise<GeolocationPosition> {
  if (!navigator.geolocation) throw 'unavailable';
  try {
    return await requestPosition({ enableHighAccuracy: precise, maximumAge: 0, timeout: 12000 });
  } catch (cause) {
    const error = cause as GeolocationPositionError;
    if (!allowFallback || error.code === 1) throw await locationFailure(error);
    try {
      return await requestPosition({ enableHighAccuracy: false, maximumAge: 30000, timeout: 6000 });
    } catch (fallbackCause) {
      throw await locationFailure(fallbackCause as GeolocationPositionError);
    }
  }
}

function validPin(pin?: string | null) { return /^[1-9]\d{5}$/.test(pin?.trim() ?? ''); }
type AddressForm = {
  address_name: string; recipient_name: string; mobile: string; address_line1: string;
  address_line2: string; landmark: string; pincode: string;
};
const blankAddress: AddressForm = {
  address_name: "", recipient_name: "", mobile: "", address_line1: "",
  address_line2: "", landmark: "", pincode: "",
};
const supabase = createClient();

export default function BodhiMartCheckoutPage() {
  const router = useRouter();
  const language = useBodhiMartLanguage();
  const [items, setItems] = useState<Line[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState("NEW");
  const [addressForm, setAddressForm] = useState<AddressForm>(blankAddress);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("STANDARD");
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationIssue, setLocationIssue] = useState<LocationIssue | null>(null);
  const [quickQuote, setQuickQuote] = useState<QuickQuote | null>(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotId, setSlotId] = useState('');
  const [slotAddress, setSlotAddress] = useState('');
  const [slotsUnavailable, setSlotsUnavailable] = useState(false);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [step, setStep] = useState<'delivery' | 'review'>('delivery');
  const [onlineAvailable, setOnlineAvailable] = useState(false);
  const [payOnline, setPayOnline] = useState(false);
  const requestId = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!user && authError?.message === 'Auth session missing!') {
        router.replace('/login?account=buyer&redirect=%2Fbodhimart%2Fcheckout');
        return;
      }
      if (authError) throw authError;
      if (!user) { router.replace('/login?account=buyer&redirect=%2Fbodhimart%2Fcheckout'); return; }

      const [{ data: cartRow, error: cartError }, { data: addressRows, error: addressError }] =
        await Promise.all([
          supabase.from("marketplace_carts").select("id").eq("user_id", user.id).maybeSingle(),
          supabase.from("marketplace_customer_addresses")
            .select(addressFields)
            .eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at", { ascending: false }),
        ]);
      if (cartError) throw cartError;
      if (addressError) throw addressError;
      const saved = (addressRows || []) as Address[];
      setAddresses(saved);
      setAddressId(saved.find((item) => item.is_default)?.id || saved[0]?.id || "NEW");
      if (!cartRow) { setItems([]); return; }

      const { data: cartRows, error: cartItemsError } = await supabase
        .from("marketplace_cart_items").select("id, product_id, quantity, price_snapshot")
        .eq("cart_id", cartRow.id).order("created_at", { ascending: true });
      if (cartItemsError) throw cartItemsError;
      const cartItems = (cartRows || []) as CartItem[];
      if (!cartItems.length) { setItems([]); return; }

      const ids = cartItems.map((item) => item.product_id);
      const [{ data: productRows, error: productError }, { data: stocks, error: stockError }] =
        await Promise.all([
          supabase.from("marketplace_products")
            .select("id, product_id, name, sku, unit, mrp, selling_price, tax_percent, minimum_order_quantity, maximum_order_quantity, status")
            .in("id", ids),
          supabase.from("marketplace_public_inventory").select("product_id, available_quantity").in("product_id", ids),
        ]);
      if (productError) throw productError;
      if (stockError) throw stockError;

      const byId: Record<string, Product> = {};
      for (const product of (productRows || []) as Product[]) byId[product.id] = product;
      const normalized = await Promise.all(cartItems.map(async (item) => {
        const price = Number(byId[item.product_id]?.selling_price);
        if (byId[item.product_id] && Number.isFinite(price) && price !== Number(item.price_snapshot)) {
          const { error: updateError } = await supabase.from("marketplace_cart_items")
            .update({ price_snapshot: price, updated_at: new Date().toISOString() }).eq("id", item.id);
          if (updateError) throw updateError;
          return { ...item, price_snapshot: price };
        }
        return item;
      }));
      const stockById: Record<string, number> = {};
      for (const row of stocks || []) stockById[row.product_id] = Number(row.available_quantity || 0);
      setItems(normalized.map((item) => ({
        ...item, product: byId[item.product_id] || null, availableStock: stockById[item.product_id] || 0,
      })));
    } catch (cause: unknown) {
      console.error(cause);
      setError(cause instanceof Error ? cause.message : "Unable to prepare checkout.");
    } finally { setLoading(false); }
  }, [router]);

  useEffect(() => {
    // Checkout setup loads the signed-in shopper's cart and delivery addresses.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/bodhimart/payment-options', { signal: controller.signal, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((options) => { if (!controller.signal.aborted) setOnlineAvailable(options?.online === true); })
      .catch(() => { /* The seller payment option is still available. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (step === 'review') reviewHeading.current?.focus();
  }, [step]);

  const subtotal = useMemo(() => items.reduce(
    (sum, item) => sum + Math.round(Number(item.product?.selling_price || 0) * Number(item.quantity) * 100) / 100, 0
  ), [items]);
  const tax = useMemo(() => items.reduce((sum, item) => {
    const base = Number(item.product?.selling_price || 0) * Number(item.quantity);
    return sum + Math.round(base * Number(item.product?.tax_percent || 0)) / 100;
  }, 0), [items]);
  const selectedAddress = addresses.find((item) => item.id === addressId);
  const quick = deliveryMethod === 'QUICK';
  const busy = submitting || savingAddress || locationBusy;
  const matchingQuote = quickQuote?.addressId === addressId ? quickQuote : null;
  const visibleSlots = quick ? matchingQuote?.slots ?? [] : slotAddress === addressId ? slots : [];
  const chosenSlot = deliveryMethod === 'PICKUP' ? undefined : visibleSlots.find((slot) => slot.id === slotId);
  const deliveryFee = Number(chosenSlot?.fee || 0);
  const total = subtotal + tax + deliveryFee;

  useEffect(() => {
    if (deliveryMethod !== 'STANDARD' || addressId === 'NEW' || items.length === 0) return;
    let current = true;
    supabase.rpc('bodhimart_checkout_delivery_slots', { p_address: addressId }).then(({ data, error }) => {
      if (!current) return;
      setSlots(error ? [] : data ?? []);
      setSlotsUnavailable(Boolean(error));
      setSlotAddress(addressId);
    });
    return () => { current = false; };
  }, [addressId, deliveryMethod, items]);

  async function loadQuickQuote(address: Address, fix: GeolocationPosition) {
    if (fix.coords.accuracy > 150) { setLocationIssue('inaccurate'); return; }
    if (!validPin(address.pincode)) return;
    try {
      const { latitude, longitude, accuracy } = fix.coords;
      const { data, error: quoteError } = await supabase.rpc('bodhimart_checkout_quick_slots', {
        p_address: address.id, p_lat: latitude, p_lon: longitude, p_accuracy: accuracy,
      });
      if (quoteError) throw quoteError;
      setQuickQuote({ addressId: address.id, slots: data ?? [] });
    } catch {
      setLocationIssue('check');
    }
  }

  async function detectCurrentLocation() {
    if (busy) return;
    setLocationBusy(true);
    setLocationIssue(null);
    setPosition(null);
    setQuickQuote(null);
    if (quick) setSlotId('');
    try {
      const fix = await currentPosition(quick, true);
      setPosition(fix);
      if (quick && selectedAddress) await loadQuickQuote(selectedAddress, fix);
    } catch (issue) {
      setLocationIssue(issue as PositionIssue);
    } finally {
      setLocationBusy(false);
    }
  }

  async function persistAddress(userId: string) {
    const { address_name, recipient_name, mobile, address_line1, address_line2, landmark, pincode } = addressForm;
    if (!recipient_name.trim() || !mobile.trim() || !address_line1.trim()) {
      throw new Error(language === 'hi' ? 'नाम, मोबाइल और पूरा पता दर्ज करें।' : 'Enter the recipient name, mobile number, and delivery address.');
    }
    if ((quick || pincode.trim()) && !validPin(pincode)) {
      throw new Error(language === 'hi' ? 'सही 6 अंकों का पिन कोड दर्ज करें।' : 'Enter a valid six-digit PIN code.');
    }

    const { data, error: saveError } = await supabase.from("marketplace_customer_addresses")
      .insert({
        user_id: userId,
        address_name: address_name.trim() || null,
        recipient_name: recipient_name.trim(),
        mobile: mobile.trim(),
        address_line1: address_line1.trim(),
        address_line2: address_line2.trim() || null,
        landmark: landmark.trim() || null,
        pincode: pincode.trim() || null,
        is_default: addresses.length === 0,
      }).select(addressFields).single();
    if (saveError || !data) throw new Error(language === 'hi' ? 'पता सहेजा नहीं जा सका। फिर कोशिश करें।' : 'Could not save the address. Try again.');
    const address: Address = data;
    setAddresses((current) => [address, ...current]);
    setAddressId(address.id);
    setAddressForm(blankAddress);
    return address;
  }

  async function saveNewAddress() {
    if (busy || addressId !== 'NEW') return;
    setSavingAddress(true);
    setAddressError('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login?account=buyer&redirect=%2Fbodhimart%2Fcheckout');
        return;
      }
      const address = await persistAddress(user.id);
      if (quick && position && Date.now() - position.timestamp <= 120000) {
        setLocationIssue(null);
        await loadQuickQuote(address, position);
      }
    } catch (cause) {
      setAddressError(cause instanceof Error ? cause.message : language === 'hi' ? 'पता सहेजा नहीं जा सका।' : 'Could not save the address.');
    } finally {
      setSavingAddress(false);
    }
  }

  function slotLabel(slot: Slot) {
    const start = new Date(slot.starts_at);
    const end = new Date(slot.ends_at);
    const date = { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' } as const;
    return start.toLocaleString('en-IN', date) + ' – ' + end.toLocaleString('en-IN', date) + ' IST';
  }
  const invalidItems = items.some((item) => {
    const product = item.product;
    if (!product || product.status !== "ACTIVE") return true;
    const minimum = Math.max(1, Number(product.minimum_order_quantity) || 1);
    const maximum = product.maximum_order_quantity
      ? Math.min(item.availableStock, Number(product.maximum_order_quantity))
      : item.availableStock;
    return item.quantity < minimum || item.quantity > maximum || item.availableStock < item.quantity
      || Number(item.price_snapshot) !== Number(product.selling_price);
  });

  function money(value: number) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function setAddress<K extends keyof AddressForm>(key: K, value: AddressForm[K]) {
    setAddressForm((current) => ({ ...current, [key]: value }));
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || submittingRef.current || invalidItems || !items.length || (quick && !chosenSlot?.quick_minutes)) return;
    if (step === 'delivery') {
      if (deliveryMethod !== 'PICKUP' && addressId === 'NEW' && [addressForm.recipient_name, addressForm.mobile, addressForm.address_line1].some((value) => !value.trim())) {
        setError(language === 'hi' ? 'नाम, मोबाइल और पूरा पता दर्ज करें।' : 'Enter the recipient name, mobile number, and delivery address.');
        return;
      }
      setError('');
      setStep('review');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!user && authError?.message === 'Auth session missing!') {
        router.push('/login?account=buyer&redirect=%2Fbodhimart%2Fcheckout');
        return;
      }
      if (authError) throw authError;
      if (!user) { router.push("/login?account=buyer&redirect=%2Fbodhimart%2Fcheckout"); return; }

      const deliveryAddressId = deliveryMethod === "PICKUP" ? null
        : addressId === "NEW" ? (await persistAddress(user.id)).id : addressId;

      requestId.current ||= crypto.randomUUID();
      const commonParams = {
        p_checkout_request_id: requestId.current,
        p_delivery_address_id: deliveryAddressId,
        p_customer_notes: notes.trim() || null,
      };
      let orderResult;
      if (quick) {
        if (!chosenSlot) return;
        let fresh;
        try {
          fresh = await currentPosition(true);
        } catch (issue) {
          setLocationIssue(issue as PositionIssue);
          throw new Error(language === 'hi' ? 'त्वरित डिलीवरी के लिए अपने वर्तमान स्थान की फिर से जाँच करें।' : 'Check your current location again to place a quick delivery order.');
        }
        const { latitude, longitude, accuracy } = fresh.coords;
        if (accuracy > 150) {
          throw new Error(language === 'hi' ? 'जीपीएस की सटीकता कम है। खुले स्थान से फिर कोशिश करें।' : 'Location is too approximate. Try again from an open area.');
        }
        orderResult = await supabase.rpc('bodhimart_place_quick_order', {
          ...commonParams, p_slot: chosenSlot.id, p_expected_fee: Number(chosenSlot.fee),
          p_lat: latitude, p_lon: longitude, p_accuracy: accuracy,
        });
      } else if (chosenSlot) {
        orderResult = await supabase.rpc('bodhimart_place_scheduled_order', {
          ...commonParams, p_slot: chosenSlot.id, p_expected_fee: Number(chosenSlot.fee),
        });
      } else {
        orderResult = await supabase.rpc('place_marketplace_order', { ...commonParams, p_delivery_method: deliveryMethod });
      }
      const { data, error: orderError } = orderResult;
      if (orderError) {
        if (quick) {
          setQuickQuote(null);
          setSlotId('');
        }
        throw new Error(orderError.message);
      }
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.order_id || !result?.order_number) throw new Error("Order confirmation was not returned.");
      setOrder({
        order_id: result.order_id,
        order_number: result.order_number,
        total_amount: Number(result.total_amount || 0),
        delivery_method: deliveryMethod,
      });
      setItems([]);
      window.dispatchEvent(new Event(buyerCartChanged));
    } catch (cause: unknown) {
      console.error(cause);
      setError(cause instanceof Error ? cause.message : "Unable to place this order.");
      if (quick) setStep('delivery');
    } finally { submittingRef.current = false; setSubmitting(false); }
  }

  if (loading) return <main className="min-h-screen bg-gray-50 p-12 text-center text-gray-600"><Copy en="Preparing checkout…" hi="चेकआउट तैयार हो रहा है…" /></main>;

  if (order) return (
    <main className="min-h-screen bg-gray-50 px-4 py-16">
      <section className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
        <CheckoutProgress step="payment" />
        <div className="text-5xl text-green-700">✓</div>
        <h1 className="mt-4 text-2xl font-bold"><Copy en="Order placed" hi="ऑर्डर हो गया" /></h1>
        <p className="mt-3 text-gray-600"><Copy en="Order number:" hi="ऑर्डर संख्या:" /> <strong>{order.order_number}</strong></p>
        <p className="mt-2">Total: {money(order.total_amount)}</p>
        <div className="mt-4 text-left">
          <OrderPayment orderId={order.order_id} pickup={order.delivery_method === "PICKUP"} preferOnline={payOnline} />
        </div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link className="inline-block rounded-lg border border-green-700 px-5 py-3 font-semibold text-green-800" href={`/bodhimart/orders/${order.order_id}`}><Copy en="View / print summary" hi="सारांश देखें या प्रिंट करें" /></Link>
          <Link className="inline-block rounded-lg bg-green-700 px-5 py-3 font-semibold text-white" href="/bodhimart/orders"><Copy en="View my orders" hi="मेरे ऑर्डर देखें" /></Link>
          <Link className="inline-block rounded-lg border border-green-700 px-5 py-3 font-semibold text-green-800" href="/bodhimart/products"><Copy en="Continue shopping" hi="खरीदारी जारी रखें" /></Link>
        </div>
      </section>
    </main>
  );

  if (!items.length) return (
    <main className="min-h-screen bg-gray-50 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold"><Copy en="Your cart is empty" hi="आपकी टोकरी खाली है" /></h1>
      {error && <p className="mt-3 text-red-700">{error}</p>}
      <Link className="mt-6 inline-block rounded-lg bg-green-700 px-5 py-3 text-white" href="/bodhimart/cart"><Copy en="Return to cart" hi="टोकरी पर लौटें" /></Link>
    </main>
  );

  return (
    <main className="min-h-screen bg-gray-50 px-3 py-5 sm:px-5 sm:py-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/bodhimart/cart" className="text-sm font-semibold text-green-800 hover:underline">← Back to cart</Link>
        <h1 className="mt-4 text-3xl font-bold text-gray-900"><Copy en="Checkout" hi="चेकआउट" /></h1>
        <CheckoutProgress step={step} />
        {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {invalidItems && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Some items no longer meet the seller’s quantity, stock, or price requirements. Review your cart before ordering.</div>}

        <form onSubmit={(event) => void placeOrder(event)} className="mt-5 gap-4 [display:grid] lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
          <section hidden={step !== 'delivery'} className="min-w-0 space-y-4">
            <fieldset disabled={busy} className="m-0 min-w-0 rounded-2xl bg-white p-4 shadow-sm sm:p-5">
              <legend className="sr-only"><Copy en="Delivery method" hi="डिलीवरी का तरीका" /></legend>
              <h2 className="font-bold"><Copy en="Delivery method" hi="डिलीवरी का तरीका" /></h2>
              <div className="mt-3 flex gap-2">
                {deliveryMethods.map(({ id, en, hi, Icon }) => (
                  <label key={id}
                    className={`flex min-h-12 min-w-0 flex-1 cursor-pointer flex-wrap content-center items-center gap-x-2 gap-y-1 rounded-lg border px-2 py-2 text-xs font-semibold sm:px-3 sm:text-sm ${deliveryMethod === id ? 'border-green-700 bg-green-50 text-green-900' : 'border-gray-200'}`}>
                    <input type="radio" name="delivery" value={id} checked={deliveryMethod === id}
                      onChange={() => {
                        setDeliveryMethod(id);
                        setSlotId('');
                        setQuickQuote(null);
                        setLocationIssue(null);
                        setAddressError('');
                      }}
                      style={{ width: 14, height: 14, padding: 0, margin: 0, flexShrink: 0, accentColor: '#166534' }} />
                    <Icon size={15} className="shrink-0 text-green-800" aria-hidden="true" />
                    <span className="basis-full sm:basis-auto"><Copy en={en} hi={hi} /></span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-600">
                {quick
                  ? <Copy en="Check available slots and fees at your current location." hi="वर्तमान स्थान पर उपलब्ध समय और शुल्क जाँचें।" />
                  : deliveryMethod === 'PICKUP'
                  ? <Copy en="Collect the order from the seller." hi="विक्रेता से ऑर्डर लें।" />
                  : <Copy en="Standard delivery is free. Scheduled windows may have a fee." hi="सामान्य डिलीवरी मुफ़्त है। तय समय की डिलीवरी पर शुल्क लग सकता है।" />}
              </p>
            </fieldset>

            {deliveryMethod !== "PICKUP" && (
              <fieldset disabled={busy} className="m-0 min-w-0 rounded-2xl bg-white p-4 shadow-sm sm:p-5">
                <legend className="sr-only"><Copy en="Delivery address" hi="डिलीवरी का पता" /></legend>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h2 className="font-bold"><Copy en="Delivery address" hi="डिलीवरी का पता" /></h2>
                  <Link href="/bodhimart/addresses" className="text-xs font-semibold text-green-800 hover:underline">
                    <Copy en="Manage saved addresses" hi="सहेजे गए पते बदलें" />
                  </Link>
                </div>
                <div className="mt-3 items-end gap-x-3 gap-y-2 [display:grid] sm:grid-cols-[1fr_auto]">
                  <label className="min-w-0 text-sm font-medium">
                    <Copy en="Choose delivery address" hi="डिलीवरी का पता चुनें" />
                    <select value={addressId}
                      onChange={(event) => {
                        setAddressId(event.target.value);
                        setSlotId('');
                        setQuickQuote(null);
                        setPosition(null);
                        setLocationIssue(null);
                        setAddressError('');
                      }}
                      style={compactControl}
                      className="block rounded-lg border bg-white text-sm">
                      {addresses.map((item) => <option key={item.id} value={item.id}>{(item.address_name || item.recipient_name) + " — " + item.address_line1}</option>)}
                      <option value="NEW">{language === 'hi' ? 'नया पता जोड़ें' : 'Add a new address'}</option>
                    </select>
                  </label>
                  <button type="button" onClick={() => void detectCurrentLocation()}
                    className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-lg border border-green-700 px-2.5 text-sm font-semibold text-green-800 hover:bg-green-50 disabled:opacity-60">
                    <LocateFixed size={16} aria-hidden="true" />
                    {locationBusy
                      ? <Copy en="Finding location…" hi="स्थान खोज रहे हैं…" />
                      : <Copy en="Use current location" hi="वर्तमान स्थान इस्तेमाल करें" />}
                  </button>
                </div>
                {locationIssue ? (
                  <p role="status" className="mt-2 text-xs text-amber-900">
                    {locationIssue === 'denied' && <Copy en="Allow Location for BodhiMart in your browser’s site settings, then try again." hi="ब्राउज़र की साइट सेटिंग में बोधीमार्ट के लिए स्थान की अनुमति दें, फिर कोशिश करें।" />}
                    {locationIssue === 'device' && <Copy en="Your browser allows BodhiMart, but the device blocked the location request. Check your device’s location settings, or enter your address below for Standard Delivery." hi="ब्राउज़र ने बोधीमार्ट को अनुमति दी है, लेकिन डिवाइस ने स्थान रोक दिया। डिवाइस की स्थान सेटिंग जाँचें या सामान्य डिलीवरी के लिए नीचे अपना पता दर्ज करें।" />}
                    {locationIssue === 'unavailable' && <Copy en="The device could not find your location. Turn on Location services and try again." hi="डिवाइस को आपका स्थान नहीं मिला। स्थान सेवाएँ चालू करके फिर कोशिश करें।" />}
                    {locationIssue === 'timeout' && <Copy en="Finding your location took too long. Try again where your device has a stronger signal." hi="स्थान खोजने में अधिक समय लगा। बेहतर सिग्नल वाले स्थान पर फिर कोशिश करें।" />}
                    {locationIssue === 'inaccurate' && <Copy en="Location is too approximate for Quick Delivery. Try again with precise location enabled." hi="त्वरित डिलीवरी के लिए सटीक स्थान की अनुमति देकर फिर कोशिश करें।" />}
                    {locationIssue === 'check' && <Copy en="Could not check Quick Delivery. Try again or choose standard delivery." hi="त्वरित डिलीवरी जाँच नहीं सकी। फिर कोशिश करें या सामान्य डिलीवरी चुनें।" />}
                  </p>
                ) : position && (
                  <div role="status" className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-green-800">
                    <MapPin size={14} aria-hidden="true" />
                    <span><Copy en="Current location detected" hi="वर्तमान स्थान मिल गया" /> · ±{Math.round(position.coords.accuracy)} m</span>
                    <DeliveryMap latitude={position.coords.latitude} longitude={position.coords.longitude} />
                  </div>
                )}
                {addressId === 'NEW' ? (
                  <>
                    <div className="mt-3 grid-cols-2 gap-x-3 gap-y-2 [display:grid]">
                      <label className="text-sm font-medium"><Copy en="Recipient name" hi="प्राप्तकर्ता का नाम" /><input required autoComplete="name" value={addressForm.recipient_name} onChange={(e) => setAddress("recipient_name", e.target.value)} style={compactControl} /></label>
                      <label className="text-sm font-medium"><Copy en="Mobile number" hi="मोबाइल नंबर" /><input required type="tel" autoComplete="tel" value={addressForm.mobile} onChange={(e) => setAddress("mobile", e.target.value)} style={compactControl} /></label>
                      <label className="col-span-2 text-sm font-medium"><Copy en="Address line 1" hi="पते की पहली पंक्ति" /><input required autoComplete="address-line1" value={addressForm.address_line1} onChange={(e) => setAddress("address_line1", e.target.value)} style={compactControl} /></label>
                      <label className="text-sm font-medium"><Copy en="Address line 2 (optional)" hi="पते की दूसरी पंक्ति (वैकल्पिक)" /><input autoComplete="address-line2" value={addressForm.address_line2} onChange={(e) => setAddress("address_line2", e.target.value)} style={compactControl} /></label>
                      <label className="text-sm font-medium"><Copy en="Landmark (optional)" hi="नज़दीकी पहचान (वैकल्पिक)" /><input value={addressForm.landmark} onChange={(e) => setAddress("landmark", e.target.value)} style={compactControl} /></label>
                      <label className="text-sm font-medium"><Copy en="PIN code" hi="पिन कोड" /><input inputMode="numeric" autoComplete="postal-code" required={quick} pattern="[1-9][0-9]{5}" maxLength={6} value={addressForm.pincode} onChange={(e) => setAddress("pincode", e.target.value)} style={compactControl} /></label>
                    </div>
                    <button type="button" onClick={() => void saveNewAddress()}
                      className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-green-50 px-3 text-sm font-semibold text-green-900 hover:bg-green-100 disabled:opacity-60">
                      {savingAddress
                        ? <Copy en="Saving address…" hi="पता सहेजा जा रहा है…" />
                        : <Copy en="Save address" hi="पता सहेजें" />}
                    </button>
                    {addressError && <p role="alert" className="mt-2 text-sm text-red-800">{addressError}</p>}
                  </>
                ) : selectedAddress && (
                  <div className="mt-3 rounded-lg bg-gray-50 p-3 text-sm">
                    <strong>{selectedAddress.recipient_name}</strong>
                    <div>{[selectedAddress.address_line1, selectedAddress.address_line2, selectedAddress.landmark, selectedAddress.pincode].filter(Boolean).join(', ')}</div>
                  </div>
                )}
              </fieldset>
            )}

            {quick && visibleSlots.length === 0 && (
              <section className="space-y-2 rounded-2xl bg-white p-4 text-sm shadow-sm sm:p-5" aria-live="polite">
                <h2 className="font-bold"><Copy en="Quick delivery slots" hi="त्वरित डिलीवरी के समय" /></h2>
                {addressId === 'NEW' ? (
                  <p><Copy en="Save your address with its PIN code, then use your current location to check slots." hi="पिन कोड के साथ पता सहेजें, फिर उपलब्ध समय के लिए वर्तमान स्थान इस्तेमाल करें।" /></p>
                ) : !validPin(selectedAddress?.pincode) ? (
                  <p><Copy en="Add a six-digit PIN to this saved address or choose another address." hi="सहेजे गए पते में छह अंकों का पिन जोड़ें या दूसरा पता चुनें।" /></p>
                ) : !matchingQuote && !locationBusy ? (
                  <p><Copy en="Use current location while you are at the delivery address." hi="डिलीवरी पते पर पहुँचकर वर्तमान स्थान का इस्तेमाल करें।" /></p>
                ) : matchingQuote && !visibleSlots.length ? (
                  <p><Copy en="No quick delivery slots are available for this location and cart. Choose standard delivery or pickup." hi="इस स्थान और कार्ट के लिए त्वरित डिलीवरी उपलब्ध नहीं है। सामान्य डिलीवरी या पिकअप चुनें।" /></p>
                ) : null}
              </section>
            )}
            {deliveryMethod !== 'PICKUP' && visibleSlots.length > 0 && (
              <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
                <label className="block text-sm font-semibold" htmlFor="delivery-window"><Copy en="Delivery window" hi="डिलीवरी का समय" /></label>
                <select id="delivery-window" value={chosenSlot?.id ?? ''} disabled={busy} onChange={(event) => setSlotId(event.target.value)}
                  style={compactControl} className="block rounded-lg border bg-white text-sm">
                  <option value="">{quick ? (language === 'hi' ? 'समय चुनें' : 'Choose a quick delivery slot') : (language === 'hi' ? 'सामान्य डिलीवरी' : 'Standard delivery')}</option>
                  {visibleSlots.map((slot) => <option key={slot.id} value={slot.id}>
                    {slot.quick_minutes ? `${slot.quick_minutes} ${language === 'hi' ? 'मिनट' : 'min'} · ` : ''}{slotLabel(slot)} · {money(Number(slot.fee))}
                  </option>)}
                </select>
              </div>
            )}
            {deliveryMethod === 'STANDARD' && addressId !== 'NEW' && slotAddress === addressId && slotsUnavailable && (
              <p role="status"><Copy en="Scheduled windows are temporarily unavailable." hi="तय समय की डिलीवरी अभी उपलब्ध नहीं है।" /></p>
            )}

            <label className="block rounded-2xl bg-white p-4 text-sm font-semibold shadow-sm sm:p-5">
              <Copy en="Instructions for the seller or kitchen (optional)" hi="विक्रेता या रसोई के लिए निर्देश (वैकल्पिक)" />
              <textarea maxLength={500} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-2 w-full rounded-lg border px-3 py-3 font-normal" />
            </label>
          </section>

          {step === 'review' && <section className="h-fit space-y-4 rounded-2xl bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 ref={reviewHeading} tabIndex={-1} className="text-lg font-bold"><Copy en="Review delivery" hi="डिलीवरी की जानकारी जाँचें" /></h2>
              <button type="button" disabled={submitting} onClick={() => { setError(''); setStep('delivery'); }}
                className="min-h-10 rounded-lg border border-green-700 px-3 text-sm font-semibold text-green-800">
                <Copy en="Change delivery details" hi="डिलीवरी की जानकारी बदलें" />
              </button>
            </div>
            <p className="font-semibold text-green-900">
              {deliveryMethods.map(({ id, en, hi }) => id === deliveryMethod ? <Copy key={id} en={en} hi={hi} /> : null)}
            </p>
            {deliveryMethod !== 'PICKUP' && <div className="rounded-xl bg-green-50 p-3 text-sm">
              <p className="font-semibold">{selectedAddress?.recipient_name ?? addressForm.recipient_name}</p>
              <p>{selectedAddress ? [selectedAddress.address_line1, selectedAddress.address_line2, selectedAddress.landmark, selectedAddress.pincode].filter(Boolean).join(', ')
                : [addressForm.address_line1, addressForm.address_line2, addressForm.landmark, addressForm.pincode].filter(Boolean).join(', ')}</p>
              {chosenSlot && <p className="mt-1">{slotLabel(chosenSlot)}</p>}
            </div>}
            <fieldset disabled={submitting} className="m-0 space-y-2 border-0 p-0">
              <legend className="mb-2 font-bold"><Copy en="How would you like to pay?" hi="आप कैसे भुगतान करना चाहेंगे?" /></legend>
              <label className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm">
                <input className="!m-0 !w-auto" type="radio" name="payment" checked={!payOnline} onChange={() => setPayOnline(false)} />
                {deliveryMethod === 'PICKUP' ? <Copy en="Pay at pickup" hi="पिकअप पर भुगतान" /> : <Copy en="Pay on delivery" hi="डिलीवरी पर भुगतान" />}
              </label>
              {onlineAvailable && <label className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm">
                <input className="!m-0 !w-auto" type="radio" name="payment" checked={payOnline} onChange={() => setPayOnline(true)} />
                <Copy en="Pay online with Razorpay" hi="रेज़रपे से ऑनलाइन भुगतान करें" />
              </label>}
            </fieldset>
          </section>}

          <aside className="h-fit rounded-2xl bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-20">
            <h2 className="text-lg font-bold"><Copy en="Order summary" hi="ऑर्डर का सारांश" /></h2>
            <div className="mt-4 space-y-3">
              {items.map((item) => <div key={item.id} className="flex justify-between gap-4 text-sm">
                <span>{item.product?.name || "Unavailable product"} × {item.quantity}</span>
                <span>{money(Number(item.product?.selling_price || 0) * Number(item.quantity))}</span>
              </div>)}
              <div className="flex justify-between border-t pt-3 text-sm"><span><Copy en="Subtotal" hi="उप-योग" /></span><span>{money(subtotal)}</span></div>
              <div className="flex justify-between text-sm"><span><Copy en="Tax" hi="कर" /></span><span>{money(tax)}</span></div>
              <div className="flex justify-between text-sm"><span><Copy en="Delivery" hi="डिलीवरी" /></span><span>{money(deliveryFee)}</span></div>
              <div className="flex justify-between border-t pt-3 text-lg font-bold"><span><Copy en="Total" hi="कुल" /></span><span className="text-green-800">{money(total)}</span></div>
            </div>
            {step === 'review' && payOnline && <p className="mt-4 rounded-lg bg-green-50 p-3 text-xs text-green-900">
              <Copy en="Place your order, then continue to Razorpay to pay." hi="ऑर्डर करने के बाद भुगतान के लिए रेज़रपे पर जाएँ।" />
            </p>}
            <button type="submit" disabled={busy || invalidItems || !items.length || (quick && !chosenSlot)} className="mt-5 w-full rounded-xl bg-green-700 px-5 py-3 font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600">
              {submitting ? <Copy en="Placing order…" hi="ऑर्डर भेजा जा रहा है…" />
                : step === 'delivery' ? <Copy en="Review order" hi="ऑर्डर जाँचें" />
                : <Copy en="Place order" hi="ऑर्डर करें" />}
            </button>
          </aside>
        </form>
      </div>
    </main>
  );
}
