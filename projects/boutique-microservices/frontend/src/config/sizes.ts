// Sizes are not stored in the product database yet, so they are defined here
// per catalog category. Categories missing from this map (or mapped to null)
// are treated as one-size and can be added to the bag without picking a size.
const SIZES_BY_CATEGORY: Record<string, string[] | null> = {
  dresses: ['XS', 'S', 'M', 'L', 'XL'],
  outerwear: ['XS', 'S', 'M', 'L', 'XL'],
  clothing: ['XS', 'S', 'M', 'L', 'XL'],
  shoes: ['36', '37', '38', '39', '40', '41'],
  bags: null,
  accessories: null,
};

export const getSizesForCategory = (category?: string): string[] | null => {
  if (!category) return null;
  return SIZES_BY_CATEGORY[category.trim().toLowerCase()] ?? null;
};
