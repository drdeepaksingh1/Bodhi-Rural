insert into public.marketplace_categories (slug, name, sort_order)
values ('seeds','Agriculture',1),
('poultry','Poultry',2),
('dairy','Dairy',3),
('fisheries','Fisheries',4),
('livestock','Livestock',5),
('equipment','Farm Equipment',6),
('food-products','Food Products',7),
('shg-marketplace','SHG Marketplace',8),
('rural-services','Rural Services',9)
on conflict (slug) do nothing;

insert into public.marketplace_categories (slug, name, parent_id)
select child.slug, child.name, parent.id
from (values
('seeds', 'seeds-seeds', 'Seeds'),
('seeds', 'seeds-fertilizers', 'Fertilizers'),
('seeds', 'seeds-bio-inputs', 'Bio Inputs'),
('seeds', 'seeds-pesticides', 'Pesticides'),
('seeds', 'seeds-organic-inputs', 'Organic Inputs'),
('poultry', 'poultry-layer-feed', 'Layer Feed'),
('poultry', 'poultry-broiler-feed', 'Broiler Feed'),
('poultry', 'poultry-chicks', 'Chicks'),
('poultry', 'poultry-medicines', 'Medicines'),
('poultry', 'poultry-equipment', 'Equipment'),
('dairy', 'dairy-feed', 'Feed'),
('dairy', 'dairy-minerals', 'Minerals'),
('dairy', 'dairy-supplements', 'Supplements'),
('dairy', 'dairy-equipment', 'Equipment'),
('fisheries', 'fisheries-fish-seed', 'Fish Seed'),
('fisheries', 'fisheries-feed', 'Feed'),
('fisheries', 'fisheries-equipment', 'Equipment'),
('fisheries', 'fisheries-medicines', 'Medicines'),
('livestock', 'livestock-goat-farming', 'Goat Farming'),
('livestock', 'livestock-animal-feed', 'Animal Feed'),
('livestock', 'livestock-animal-health', 'Animal Health'),
('livestock', 'livestock-equipment', 'Equipment'),
('equipment', 'equipment-sprayers', 'Sprayers'),
('equipment', 'equipment-feeders', 'Feeders'),
('equipment', 'equipment-water-systems', 'Water Systems'),
('equipment', 'equipment-tools', 'Tools'),
('food-products', 'food-products-millets', 'Millets'),
('food-products', 'food-products-sattu', 'Sattu'),
('food-products', 'food-products-pickles', 'Pickles'),
('food-products', 'food-products-spices', 'Spices'),
('food-products', 'food-products-papad', 'Papad'),
('food-products', 'food-products-processed-foods', 'Processed Foods'),
('shg-marketplace', 'shg-marketplace-handicrafts', 'Handicrafts'),
('shg-marketplace', 'shg-marketplace-homemade-products', 'Homemade Products'),
('shg-marketplace', 'shg-marketplace-food-processing-products', 'Food Processing Products'),
('shg-marketplace', 'shg-marketplace-rural-products', 'Rural Products'),
('rural-services', 'rural-services-training', 'Training'),
('rural-services', 'rural-services-advisory', 'Advisory'),
('rural-services', 'rural-services-consulting', 'Consulting'),
('rural-services', 'rural-services-market-linkage', 'Market Linkage')
) as child(parent_slug, slug, name)
join public.marketplace_categories parent on parent.slug = child.parent_slug
on conflict (slug) do nothing;
