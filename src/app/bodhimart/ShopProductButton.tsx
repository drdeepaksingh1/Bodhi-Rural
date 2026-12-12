'use client';

import { Heart, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBodhiMartLanguage } from './language';
import ProductPhoto from './ProductPhoto';
import { queueBuyerProductAction, type BuyerProductAction } from './product-action';
import styles from './buyer-storefront.module.css';

export function ShopProductImage({ src }: { src: string }) {
  return <ProductPhoto src={src} alt="" fill sizes="(max-width: 359px) 50vw, (max-width: 1140px) 25vw, 275px"
    className={styles.productImage} onError={(event) => { event.currentTarget.hidden = true; }} />;
}

export default function ShopProductButton({ action, product, href, className }: {
  action: BuyerProductAction;
  product: { product_id: string; name: string };
  href: string;
  className?: string;
}) {
  const router = useRouter();
  const language = useBodhiMartLanguage();
  const saving = action === 'saveToWishlist';
  const label = saving
    ? language === 'hi' ? product.name + ' सहेजें' : 'Save ' + product.name
    : language === 'hi' ? product.name + ' कार्ट में जोड़ें' : 'Add ' + product.name + ' to cart';

  return (
    <Link href={href} prefetch={false} aria-label={label} title={label}
      className={[(saving ? styles.saveProduct : styles.addProduct), className].filter(Boolean).join(' ')}
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        try {
          queueBuyerProductAction(product.product_id, action);
          event.preventDefault();
          router.push(href + '&resume=1');
        } catch {
          // If storage is unavailable, the product page can still open.
        }
      }}>
      {saving ? <Heart aria-hidden="true" /> : <Plus aria-hidden="true" />}
    </Link>
  );
}
