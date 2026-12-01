'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Language = 'en' | 'hi';
const LanguageContext = createContext<Language>('en');
const preferenceKey = 'bodhimart-language';

export function useBodhiMartLanguage() {
  return useContext(LanguageContext);
}

export function Copy({ en, hi }: { en: string; hi: string }) {
  return useBodhiMartLanguage() === 'hi' ? hi : en;
}

export function SiteLanguage({ children }: { children: ReactNode }) {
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
        <div className="mx-auto flex max-w-[1320px] justify-end px-4 py-2 print:hidden">
          <div role="group" aria-label="Language" className="inline-flex rounded-full border border-[#d3e8d5] bg-white p-0.5 text-sm font-bold text-[#073719] shadow-sm">
            {([{ code: 'hi', label: 'हिंदी' }, { code: 'en', label: 'English' }] as const).map(({ code, label }) => (
              <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => changeLanguage(code)}
                className={'min-h-10 rounded-full px-4 focus-visible:outline focus-visible:outline-offset-2 ' + (language === code ? 'bg-[#ffdf00]' : 'hover:bg-[#edf7e8]')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {children}
    </LanguageContext.Provider>
  );
}
