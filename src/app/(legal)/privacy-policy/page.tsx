import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy Policy', alternates: { canonical: '/privacy-policy' } };

export default function PrivacyPolicy() {
  return <>
    <h1>Privacy Policy</h1>
    <p>This notice covers the website operated by Bodhi Rural Livelihood &amp; Agri Private Limited, including BodhiFarm and BodhiMart.</p>
    <h2>Information used by each service</h2>
    <p>We use the contact and enquiry details you provide to respond to you. Account details help us verify and administer access. Registration and application information is used to review and manage those applications. Order and delivery information is used to fulfil orders and provide support.</p>
    <h2>Service providers and storage</h2>
    <p>We use hosting and authentication services to run the website. Order information may be shared with the seller or delivery provider as needed to fulfil your order. The website stores your language preference on your device and uses session cookies to keep you signed in.</p>
    <h2>Privacy requests</h2>
    <p>For questions about retention, access, correction, deletion, or withdrawal of consent where applicable, email <a href="mailto:ceo@brlps.co.in?subject=Privacy%20request">ceo@brlps.co.in</a>. Include the service you used and the email associated with your account. We may need to verify your identity before responding. Keep passwords and verification codes private.</p>
  </>;
}
