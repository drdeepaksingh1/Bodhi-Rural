import type { Metadata } from 'next';
import './globals.css';
import { SiteLanguage } from './bodhimart/language';
import SiteHeader from '../components/SiteHeader';
import { ShopNavigation } from './bodhimart/ShopNavigation';
import { NotificationProvider } from './bodhimart/NotificationCenter';
import Footer from '../components/Footer';

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Corporation',
  '@id': 'https://www.brlps.co.in/#organization',
  name: 'Bodhi Rural',
  legalName: 'BODHI RURAL LIVELIHOOD & AGRI PRIVATE LIMITED',
  url: 'https://www.brlps.co.in',
  logo: 'https://www.brlps.co.in/branding/bodhi-rural-logo.png',
  email: ['bodhirural@gmail.com', 'ceo@brlps.co.in'],
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Islampur',
    addressLocality: 'Nalanda',
    addressRegion: 'Bihar',
    postalCode: '801303',
    addressCountry: 'IN',
  },
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.brlps.co.in'),
  title: {
    default: 'Bodhi Rural | Rural Livelihood & Agriculture',
    template: '%s | Bodhi Rural',
  },
  description: 'Bodhi Rural Livelihood & Agri Private Limited connects agriculture, rural livelihoods, farm operations, services and market access across India.',
  applicationName: 'Bodhi Rural',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'Bodhi Rural',
    title: 'Bodhi Rural | Rural Livelihood & Agriculture',
    description: 'Bodhi Rural Livelihood & Agri Private Limited connects agriculture, rural livelihoods, farm operations, services and market access across India.',
    images: [
      {
        url: 'https://www.brlps.co.in/branding/bodhi-rural-hero-v2.webp',
        width: 1200,
        height: 675,
        alt: 'Rural fields and village landscape in India',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bodhi Rural | Rural Livelihood & Agriculture',
    description: 'Bodhi Rural Livelihood & Agri Private Limited connects agriculture, rural livelihoods, farm operations, services and market access across India.',
    images: ['https://www.brlps.co.in/branding/bodhi-rural-hero-v2.webp'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html:
          `(() => {
            const embedded = navigator.userAgent.includes('BodhiMartApp/');
            const launched = new URLSearchParams(location.search).get('surface') === 'bodhimart-app';
            if (embedded || launched) document.documentElement.dataset.bodhimartApp = '';
            try {
              if (launched) sessionStorage.setItem('bodhimart-app', '1');
              if (sessionStorage.getItem('bodhimart-app') === '1') document.documentElement.dataset.bodhimartApp = '';
            } catch { /* The app entry page can still hide the footer. */ }
          })();`
        }} />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <SiteLanguage>
          <NotificationProvider>
            <SiteHeader />
            <ShopNavigation>
              {children}
              <Footer />
            </ShopNavigation>
          </NotificationProvider>
        </SiteLanguage>
      </body>
    </html>
  );
}
