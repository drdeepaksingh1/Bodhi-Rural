import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Disclaimer', alternates: { canonical: '/disclaimer' } };

export default function Disclaimer() {
  return <>
    <h1>Disclaimer</h1>
    <p>Product listings and information about availability or delivery may change. Before ordering, check the current specifications and fulfilment options. General agricultural information should be considered alongside the product instructions and local conditions.</p>
    <p>Third-party names identify the relevant products or services. For corrections or product questions, <Link href="/contact">contact Bodhi Rural</Link>. This page preserves rights available under applicable law.</p>
  </>;
}
