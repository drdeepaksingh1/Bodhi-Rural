import { publicMarketplace } from '../../lib/marketplace-public';
import RestaurantMenus, { type RestaurantDish } from './RestaurantMenus';

export default async function RestaurantDirectory() {
  const client = publicMarketplace(45);
  if (!client) return <RestaurantMenus dishes={null} />;

  const dishes: RestaurantDish[] = [];
  const pageSize = 200;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client.rpc('bodhimart_restaurant_menu')
      .order('listing_id').range(from, from + pageSize - 1);
    if (error) return <RestaurantMenus dishes={null} />;
    dishes.push(...(data ?? []));
    if (!data || data.length < pageSize) return <RestaurantMenus dishes={dishes} />;
  }
}
