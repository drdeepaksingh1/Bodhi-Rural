import { belongsToCategory } from './category-tree';
import GroceryShop, { type GroceryCategory, type GroceryProduct } from './GroceryShop';
import { readPublicCatalogue } from './public-catalogue';

export default async function GroceryDirectory({ groups }: { groups: readonly GroceryCategory[] }) {
  const catalogue = await readPublicCatalogue();
  if (!catalogue) return <GroceryShop groups={groups} products={null} />;

  const byId = new Map(catalogue.categories.map((category) => [category.id, category]));
  const bySlug = new Map(catalogue.categories.map((category) => [category.slug, category]));
  const inventory = new Map(catalogue.inventory.map((row) => [row.product_id, row.available_quantity]));
  const products = catalogue.products.flatMap((product): GroceryProduct[] => {
    const categories = groups.filter((group) => [group.slug, ...(group.aliases ?? [])].some((slug) => {
      const root = bySlug.get(slug);
      return root && belongsToCategory(product.category_id, root.id, byId);
    })).map(({ slug }) => slug);
    return categories.length ? [{
      id: product.id,
      code: product.product_id,
      name: product.name,
      brand: product.brand,
      unit: product.unit,
      photo: product.image_url?.startsWith('https://') ? product.image_url : null,
      price: product.selling_price,
      mrp: product.mrp,
      available: Math.min(inventory.get(product.id) ?? 0, product.maximum_order_quantity ?? Infinity)
        >= (product.minimum_order_quantity ?? 1),
      delivery: product.delivery_available,
      categories,
    }] : [];
  }).sort((first, second) => Number(second.available) - Number(first.available) || first.name.localeCompare(second.name));

  return <GroceryShop groups={groups} products={products} />;
}
