import type { Metadata } from 'next';
import BusinessEnquiry from './BusinessEnquiry';

export const metadata: Metadata = {
  title: 'Bulk Quotes and Supplier Enquiries | BodhiMart Business',
  description: 'Request a bulk sourcing quote or enquire about supplying agricultural products to BodhiMart.',
  alternates: { canonical: '/bodhimart/business-enquiry' },
};

export default async function BusinessEnquiryPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  return <BusinessEnquiry supplierMode={type === 'supplier'} online={Boolean(process.env.BODHI_ENQUIRY_WEBHOOK_URL && process.env.BODHI_ENQUIRY_WEBHOOK_TOKEN)} />;
}
