import { Copy } from './language';
import ShopProducts from './ShopProducts';
import type { Metadata } from "next";
import Link from "next/link";
import { BuyerDepartment } from './BuyerDepartment';

export const metadata: Metadata = {
  title: "BodhiMart | Farm & Rural Marketplace",
  description:
    "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
  alternates: { canonical: "/bodhimart" },
  openGraph: {
    type: "website",
    title: "BodhiMart | Farm & Rural Marketplace",
    description:
      "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
    url: "/bodhimart",
  },
  twitter: {
    card: "summary_large_image",
    title: "BodhiMart | Farm & Rural Marketplace",
    description:
      "Explore BodhiMart, the farm and rural marketplace for agricultural inputs, livestock supplies, groceries and everyday essentials.",
  },
};

export const revalidate = 300;

export default function BodhiMartPage() {
  return (
    <main className="bg-[#f5f4eb] text-[#173b2b]">
      <BuyerDepartment />
      <div className="mx-auto max-w-7xl space-y-8 px-3 py-5 sm:px-6">
        <ShopProducts />

        <section aria-labelledby="business-title" className="rounded-2xl border border-[#e2e8dd] bg-white p-5">
          <h2 id="business-title" className="text-xl font-bold">BodhiMart Business</h2>
          <p className="mt-2"><Copy en="Bulk sourcing enquiries for businesses and institutions in India and overseas." hi="भारत और विदेशों में व्यवसायों और संस्थानों के लिए थोक खरीद की पूछताछ।" /></p>
          <Link href="/bodhimart/business-enquiry" className="mt-3 inline-block font-semibold underline underline-offset-4">
            <Copy en="Request a Bulk Quote" hi="थोक मूल्य पूछें" />
          </Link>
        </section>

        <nav aria-label="BodhiMart services" className="flex flex-wrap gap-x-5 gap-y-3 pb-2 text-sm font-semibold underline underline-offset-4">
          <Link href="/bodhimart/account"><Copy en="My account" hi="मेरा खाता" /></Link>
          <Link href="/bodhimart/cart"><Copy en="Shopping cart" hi="खरीदारी की टोकरी" /></Link>
          <Link href="/bodhimart/seller/register"><Copy en="Sell on BodhiMart" hi="BodhiMart पर बेचें" /></Link>
      <Link href="/bodhimart/delivery/register"><Copy en="Register as a delivery partner" hi="डिलीवरी पार्टनर पंजीकरण" /></Link>
        </nav>
      </div>
    </main>
  );
}
