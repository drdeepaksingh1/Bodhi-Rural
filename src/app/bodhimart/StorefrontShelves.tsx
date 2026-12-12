import Link from 'next/link';
import { ChevronRight, Package } from 'lucide-react';
import { belongsToCategory } from './category-tree';
import { Copy } from './language';
import { readPublicCatalogue, type Product } from './public-catalogue';
import ShopProductButton, { ShopProductImage } from './ShopProductButton';
import styles from './buyer-storefront.module.css';

type Shelf = {
  en: string;
  hi: string;
  categorySlugs: readonly string[];
  href: string;
};

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

function discount(product: Product) {
  return product.mrp > product.selling_price
    ? Math.round(100 * (product.mrp - product.selling_price) / product.mrp)
    : 0;
}

export function ShelfLoading() {
  return <div role="status" className={styles.shelfLoading} aria-label="Loading products">
    {Array.from({ length: 4 }, (_, index) => <span key={index} />)}
  </div>;
}

export default async function StorefrontShelves({ shelves, returnTo }: {
  shelves: Shelf[];
  returnTo: string;
}) {
  const catalogue = await readPublicCatalogue();
  const stockIds = new Set(catalogue?.inventory.filter(({ available_quantity }) => available_quantity > 0)
    .map(({ product_id }) => product_id));
  const categories = new Map(catalogue?.categories.map((item) => [item.id, item]));
  const listed = (catalogue?.products ?? []).sort((first, second) =>
    Number(stockIds.has(second.id)) - Number(stockIds.has(first.id)) ||
    discount(second) - discount(first)
  );

  return shelves.map((shelf, index) => {
    const roots = Array.from(categories.values()).filter(({ slug }) => shelf.categorySlugs.includes(slug));
    const generalShelf = shelf.categorySlugs.length === 0;
    const products = (generalShelf
      ? listed.filter((item) => stockIds.has(item.id))
      : listed.filter((item) => roots.some((root) => belongsToCategory(item.category_id, root.id, categories)))).slice(0, 4);
    if (index > 0 && !products.length) return null;

    const noDeals = generalShelf && !products.some((item) => discount(item));
    return (
      <section key={shelf.href} aria-labelledby={'storefront-shelf-' + index} className={styles.shelf}>
        <div className={styles.shelfHeader}>
          <h2 id={'storefront-shelf-' + index}><Copy en={noDeals ? 'In-stock products' : shelf.en} hi={noDeals ? 'स्टॉक में उपलब्ध उत्पाद' : shelf.hi} /></h2>
          <Link href={shelf.href}><Copy en="View all" hi="सभी देखें" /><ChevronRight size={16} aria-hidden="true" /></Link>
        </div>
        {!catalogue
          ? <p role="status"><Copy en="Products could not load. Try the full catalogue." hi="उत्पाद लोड नहीं हुए। पूरा कैटलॉग खोलें।" /></p>
          : !products.length
            ? <p><Copy en="No products available here right now." hi="अभी यहाँ कोई उत्पाद उपलब्ध नहीं है।" /></p>
            : <ul className={styles.productGrid}>
              {products.map((item) => {
                const href = '/bodhimart/products/' + encodeURIComponent(item.product_id) + '?from=' + encodeURIComponent(returnTo);
                const savings = discount(item);
                const product = { name: item.name, product_id: item.product_id };
                const picture = item.image_url?.startsWith('https://') ? item.image_url : null;
                return (
                  <li key={item.id} className={styles.productCard}>
                    <div className={styles.productArt}>
                      <Link href={href} aria-label={item.name} tabIndex={-1}>
                        <Package size={26} aria-hidden="true" />
                        {picture && <ShopProductImage src={picture} />}
                        {savings > 0 && <span className={styles.discount}>{savings}% <Copy en="OFF" hi="छूट" /></span>}
                      </Link>
                      <ShopProductButton action="saveToWishlist" product={product} href={href} />
                    </div>
                    <div className={styles.productInfo}>
                      <Link href={href} className={styles.productName}>{item.name}</Link>
                      <div className={styles.productBottom}>
                        <p className={styles.productPrice}>
                          <strong>{money.format(item.selling_price)}</strong>
                          {savings > 0 && <del>{money.format(item.mrp)}</del>}
                        </p>
                        {stockIds.has(item.id) && <ShopProductButton action="addToCart" product={product} href={href} />}
                      </div>
                      {!stockIds.has(item.id) && <span className={styles.outOfStock}><Copy en="Out of stock" hi="स्टॉक में नहीं" /></span>}
                    </div>
                  </li>
                );
              })}
            </ul>}
      </section>
    );
  });
}
