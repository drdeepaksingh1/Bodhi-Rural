'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { usePathname } from 'next/navigation';
import { usesBuyerLayout } from './buyer-layout-routes';
import { usesSellerWorkspace } from './seller/workspace-routes';

type Language = 'en' | 'hi';
const LanguageContext = createContext<Language>('en');
const ChangeLanguageContext = createContext<(language: Language) => void>(() => {});
const preferenceKey = 'bodhimart-language';

export function useBodhiMartLanguage() {
  return useContext(LanguageContext);
}

export function Copy({ en, hi }: { en: string; hi: string }) {
  return useBodhiMartLanguage() === 'hi' ? hi : en;
}

export function BuyerLanguageSwitch({ compact = false }: { compact?: boolean } = {}) {
  const language = useBodhiMartLanguage();
  const changeLanguage = useContext(ChangeLanguageContext);
  return (
    <div role="group" aria-label={language === 'hi' ? 'भाषा' : 'Language'}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border border-yellow-300 bg-white p-0.5 text-[#064619] ${compact ? 'h-7' : 'h-8 sm:h-9'}`}>
      <button type="button" lang="hi" aria-pressed={language === 'hi'} onClick={() => changeLanguage('hi')}
        className={`h-full rounded-full font-bold aria-pressed:bg-[#ffdb19] ${compact ? 'px-1.5 text-[11px]' : 'px-2 text-xs sm:px-3'}`}>हिंदी</button>
      <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => changeLanguage('en')}
        className={`h-full rounded-full font-bold aria-pressed:bg-[#ffdb19] ${compact ? 'px-1.5 text-[11px]' : 'px-2 text-xs sm:px-3'}`}>English</button>
    </div>
  );
}

export function SiteLanguage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [language, setLanguage] = useState<Language>('en');

  useEffect(() => {
    try {
      if (localStorage.getItem(preferenceKey) === 'hi') setLanguage('hi');
    } catch {
      // The selector still works without storage.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function changeLanguage(language: Language) {
    setLanguage(language);
    try {
      localStorage.setItem(preferenceKey, language);
    } catch {
      // Keep the preference for this visit.
    }
  }

  return (
    <LanguageContext.Provider value={language}>
      <ChangeLanguageContext.Provider value={changeLanguage}>
        {!usesBuyerLayout(pathname) && !usesSellerWorkspace(pathname) && <div className="mx-auto flex max-w-[1320px] justify-end px-4 py-2 print:hidden">
          <label className="flex items-center gap-3 text-sm font-semibold">
            <Copy en="Language" hi="भाषा" />
            <select className="min-h-11 rounded-lg border border-gray-300 bg-white px-3"
              value={language} onChange={(event) => changeLanguage(event.target.value === 'hi' ? 'hi' : 'en')}>
              <option value="en" lang="en">English</option>
              <option value="hi" lang="hi">हिन्दी</option>
            </select>
          </label>
        </div>}
        {children}
      </ChangeLanguageContext.Provider>
    </LanguageContext.Provider>
  );
}
