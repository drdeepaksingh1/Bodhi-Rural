import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Terms & Conditions', alternates: { canonical: '/terms-and-conditions' } };

export default function Terms() {
  return <>
    <h1>Terms &amp; Conditions</h1>
    <p>Bodhi Rural Livelihood &amp; Agri Private Limited operates this website. Keep your account information accurate and protect your sign-in details.</p>
    <h2>Listings, orders, and enquiries</h2>
    <p>Before ordering, review the product, unit, quantity, price, and fulfilment options shown for your order. Product availability can change. A bulk enquiry requests a quotation. Any agreed bulk purchase is subject to its written quotation and acceptance terms.</p>
    <h2>Order support</h2>
    <p>See <Link href="/bodhimart/help">BodhiMart Help</Link> for delivery, cancellation, return, and refund enquiries. Include your order reference when contacting support. These terms preserve rights available under applicable law.</p>
  </>;
}
