'use client';

import Link from 'next/link';
import { Copy } from '../app/bodhimart/language';
import { usesBuyerLayout } from '../app/bodhimart/buyer-layout-routes';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [redirectPath, setRedirectPath] = useState<string | null>(null);
  const [loginAccount, setLoginAccount] = useState<'buyer' | 'seller' | null>(null);

  const syncRedirectPath = useEffectEvent(() => {
    if (pathname === '/login') {
      const params = new URLSearchParams(window.location.search);
      setRedirectPath(params.get('redirect'));
      const account = params.get('account');
      setLoginAccount(account === 'buyer' || account === 'seller' ? account : null);
    } else {
      setRedirectPath(null);
      setLoginAccount(null);
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => syncRedirectPath(), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  function closeMenu() {
    setMenuOpen(false);
  }

  const isBodhiMartPage = pathname.startsWith('/bodhimart');
  const loginHref = isBodhiMartPage
    ? '/bodhimart/login'
    : loginAccount
      ? `/login?account=${loginAccount}${redirectPath ? `&redirect=${encodeURIComponent(redirectPath)}` : ''}`
      : '/login';
  const loginLabel = isBodhiMartPage
    ? 'Buyer / Seller Login'
    : loginAccount === 'seller'
      ? 'Seller Login'
      : loginAccount === 'buyer'
        ? 'Buyer Login'
        : 'Login';
  const loginPageIsActive = pathname === '/login' || pathname === '/bodhimart/login';

  const navigation = isBodhiMartPage && pathname !== '/bodhimart/business-enquiry'
    ? [
        { href: '/bodhimart', en: 'Shop', hi: 'खरीदारी' },
        { href: '/bodhimart/products', en: 'Products', hi: 'उत्पाद' },
        { href: '/bodhimart/business-enquiry', en: 'BodhiMart Business', hi: 'BodhiMart बिज़नेस' },
        { href: '/bodhimart/help', en: 'Help', hi: 'सहायता' },
      ]
    : [
        { href: '/about', en: 'Company', hi: 'कंपनी' },
        { href: '/#businesses', en: 'Businesses', hi: 'व्यवसाय' },
        { href: '/skills-training', en: 'Training', hi: 'प्रशिक्षण' },
        { href: '/success-stories', en: 'Success Stories', hi: 'सफलता की कहानियाँ' },
        { href: '/partnerships', en: 'Partnerships', hi: 'साझेदारियाँ' },
        { href: '/projects', en: 'Projects', hi: 'परियोजनाएँ' },
        { href: '/bodhimart', en: 'Marketplace', hi: 'बाज़ार' },
        { href: '/contact', en: 'Contact', hi: 'संपर्क' },
        { href: '/bodhimart/business-enquiry', en: 'Request a Bulk Quote', hi: 'थोक मूल्य पूछें' },
      ];

  function isActive(href: string) {
    if (href === '/bodhimart') return pathname === href;

    // Normal page URL
    if (pathname === href || pathname.startsWith(`${href}/`)) {
      return true;
    }

    // Login page reached through a protected page
    if (pathname === '/login' && redirectPath) {
      if (
        redirectPath === href ||
        redirectPath.startsWith(`${href}/`)
      ) {
        return true;
      }
    }

    // Home
    if (href === '/') {
      return pathname === '/';
    }

    return false;
  }

  if (usesBuyerLayout(pathname)) return null;

  return (
    <header
      style={{
        background: 'var(--green2)',
        color: '#ffffff',
        width: '100%',
      }}
    >
      {isBodhiMartPage && (
        <div className="border-b border-white/20 px-4">
          <div className="mx-auto max-w-[1320px]">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4">
              <span aria-hidden="true">←</span>
              <Copy en="Back to Bodhi Rural" hi="बोधी रूरल पर वापस जाएँ" />
            </Link>
          </div>
        </div>
      )}
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: isBodhiMartPage ? undefined : '1304px',
          minHeight: '82px',
          gap: '20px',
        }}
      >
        {/* Logo */}
        <Link
          href="/"
          onClick={closeMenu}
          style={{
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <Image
            src="/branding/bodhi-rural-logo.png"
            alt="BODHI RURAL LIVELIHOOD & AGRI PRIVATE LIMITED"
            width={302}
            height={90}
            priority
            style={{
              width: '220px',
              height: 'auto',
              objectFit: 'contain',
            }}
          />
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="desktopNav"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isBodhiMartPage ? '12px' : '4px',
          }}
        >
          {navigation.map(({ href, en, hi }) => (
            <NavLink key={href} href={href} active={isActive(href)}>
              <Copy en={en} hi={hi} />
            </NavLink>
          ))}

          <Link
            href={loginHref}
            aria-current={loginPageIsActive ? 'page' : undefined}
            style={{
              background: '#ffffff',
              color: 'var(--green2)',
              fontWeight: 700,
              padding: '9px 18px',
              borderRadius: '6px',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              marginLeft: '4px',
            }}
          >
            <Copy en={loginLabel} hi={isBodhiMartPage ? 'खरीदार / विक्रेता लॉग इन' : loginAccount === 'seller' ? 'विक्रेता लॉग इन' : loginAccount === 'buyer' ? 'खरीदार लॉग इन' : 'लॉग इन'} />
          </Link>
        </nav>

        {/* Mobile Menu Button */}
        <button
          type="button"
          className="mobileMenuButton"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={
            menuOpen ? 'Close menu' : 'Open menu'
          }
          aria-expanded={menuOpen}
          style={{
            display: 'none',
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.5)',
            color: '#ffffff',
            borderRadius: '6px',
            padding: '7px 11px',
            fontSize: '24px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          {menuOpen ? '×' : '☰'}
        </button>
      </div>

      {/* Mobile Navigation */}
      {menuOpen && (
        <div
          className="mobileMenu"
          style={{
            background: 'var(--green2)',
            borderTop:
              '1px solid rgba(255,255,255,0.2)',
            padding: '10px 20px 18px',
          }}
        >
          {navigation.map(({ href, en, hi }) => (
            <MobileLink key={href} href={href} active={isActive(href)} onClick={closeMenu}>
              <Copy en={en} hi={hi} />
            </MobileLink>
          ))}

          <Link
            href={loginHref}
            onClick={closeMenu}
            aria-current={loginPageIsActive ? 'page' : undefined}
            style={{
              display: 'block',
              marginTop: '8px',
              padding: '11px 14px',
              background: '#ffffff',
              color: 'var(--green2)',
              borderRadius: '6px',
              textDecoration: 'none',
              fontWeight: 700,
              textAlign: 'center',
            }}
          >
            <Copy en={loginLabel} hi={isBodhiMartPage ? 'खरीदार / विक्रेता लॉग इन' : loginAccount === 'seller' ? 'विक्रेता लॉग इन' : loginAccount === 'buyer' ? 'खरीदार लॉग इन' : 'लॉग इन'} />
          </Link>
        </div>
      )}

      {/* Responsive CSS */}
      <style jsx>{`
        .desktopNav {
          display: flex !important;
        }

        .mobileMenuButton {
          display: none !important;
        }

        @media (max-width: 1260px) {
          .desktopNav {
            display: none !important;
          }

          .mobileMenuButton {
            display: block !important;
          }
        }

        @media (max-width: 600px) {
          .container {
            padding-left: 15px;
            padding-right: 15px;
          }

          img {
            width: 180px !important;
          }
        }
      `}</style>
    </header>
  );
}


function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      style={{
        color: '#ffffff',
        textDecoration: 'none',
        fontWeight: active ? 700 : 500,
        whiteSpace: 'nowrap',
        padding: '8px 10px',
        borderRadius: '5px',
        background: active
          ? 'rgba(255,255,255,0.16)'
          : 'transparent',
        borderBottom: active
          ? '2px solid #ffffff'
          : '2px solid transparent',
      }}
    >
      {children}
    </Link>
  );
}

function MobileLink({
  href,
  onClick,
  active,
  children,
}: {
  href: string;
  onClick: () => void;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      style={{
        display: 'block',
        color: '#ffffff',
        textDecoration: 'none',
        padding: '11px 8px',
        borderBottom:
          '1px solid rgba(255,255,255,0.15)',
        fontWeight: active ? 700 : 500,
        background: active
          ? 'rgba(255,255,255,0.12)'
          : 'transparent',
        borderRadius: '4px',
      }}
    >
      {children}
    </Link>
  );
}
