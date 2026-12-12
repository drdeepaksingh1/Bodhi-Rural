'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { Copy, useBodhiMartLanguage } from './language';
import styles from './buyer-storefront.module.css';

export default function BuyerSearch({ title, hindiTitle, category }: {
  title: string;
  hindiTitle: string;
  category: string;
}) {
  const language = useBodhiMartLanguage();
  const router = useRouter();
  const inputId = useId();
  return (
    <form action="/bodhimart/products" role="search" className={styles.search} onSubmit={(event) => {
      event.preventDefault();
      const search = String(new FormData(event.currentTarget).get('search') ?? '').trim();
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (search) params.set('search', search);
      router.push('/bodhimart/products' + (params.size ? '?' + params.toString() : ''));
    }}>
      {category && <input type="hidden" name="category" value={category} />}
      <Search size={21} aria-hidden="true" />
      <label htmlFor={inputId} className="sr-only"><Copy en={title} hi={hindiTitle} /></label>
      <input id={inputId} name="search" type="search" maxLength={100} placeholder={language === 'hi' ? hindiTitle : title} />
      <button type="submit"><Copy en="Search" hi="खोजें" /></button>
    </form>
  );
}
