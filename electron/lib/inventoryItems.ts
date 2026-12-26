import { IItem } from '@dschu012/d2s/lib/d2/types';

const UNIQUE_QUALITY = 7;
const jewelryTypes = new Set(['amu', 'rin', 'jew']);
const charmCategories = new Set(['cm1', 'cm2', 'cm3']);
const rarityNames: {[quality: number]: string} = {
  1: 'Low',
  2: 'Normal',
  3: 'Superior',
  4: 'Magic',
  5: 'Set',
  6: 'Rare',
  7: 'Unique',
  8: 'Crafted',
};
const inventoryCategories: {[type: string]: string} = {
  amu: 'Amulets',
  rin: 'Rings',
  jew: 'Jewels',
  cm1: 'Small Charms',
  cm2: 'Large Charms',
  cm3: 'Grand Charms',
};

/*
 * BEHAVIOR
 * Arguments: accepts any parsed Diablo 2 item.
 * Requirements: the parser must have populated the item type and quality.
 * Returns true for rings, amulets, and jewels that are not Unique; otherwise returns false.
 */
export const isNonUniqueJewelry = (item: IItem): boolean =>
  jewelryTypes.has(item.type) && item.quality !== UNIQUE_QUALITY;

/*
 * BEHAVIOR
 * Arguments: accepts any parsed Diablo 2 item.
 * Requirements: the parser must have populated the item type or categories.
 * Returns true for any recognized non-unique small, large, or grand charm; otherwise false.
 */
export const isCharm = (item: IItem): boolean =>
  (charmCategories.has(item.type) || !!item.categories?.includes('Charm'))
  && item.quality !== UNIQUE_QUALITY;

/*
 * BEHAVIOR
 * Arguments: accepts any parsed Diablo 2 item.
 * Requirements: item type, category, and quality metadata must be available.
 * Returns true when the item belongs in either the Jewelry or Charms inventory; otherwise false.
 */
export const isInventoryItem = (item: IItem): boolean =>
  isNonUniqueJewelry(item) || isCharm(item);

/*
 * BEHAVIOR
 * Arguments: accepts any parsed Diablo 2 item.
 * Requirements: the parser's numeric quality field is used when available.
 * Returns its gameplay rarity name, or null when the quality is absent or unknown.
 */
export const getItemRarity = (item: IItem): string | null =>
  rarityNames[item.quality] || null;

/*
 * BEHAVIOR
 * Arguments: accepts an item intended for the Jewelry or Charms inventory.
 * Requirements: the parser must have populated its basic item metadata.
 * Returns its gameplay rarity, falling back to Normal for base items without quality metadata.
 */
export const getInventoryItemRarity = (item: IItem): string =>
  getItemRarity(item) || 'Normal';

/*
 * BEHAVIOR
 * Arguments: accepts an item intended for the Jewelry or Charms inventory.
 * Requirements: the parser must have populated its item type.
 * Returns the translated category key used to group the item in the list.
 */
export const getInventoryItemCategory = (item: IItem): string =>
  inventoryCategories[item.type] || item.type_name || item.type;

/*
 * BEHAVIOR
 * Arguments: accepts a parsed ring, amulet, jewel, or charm.
 * Requirements: the parser must have populated its type and quality metadata.
 * Returns the name the player sees in-game, or the base name when the item has no affix name.
 */
export const getInventoryItemName = (item: IItem): string => {
  const rarity = getInventoryItemRarity(item);
  if (rarity === 'Magic') {
    return [item.magic_prefix_name, item.type_name, item.magic_suffix_name]
      .filter(Boolean)
      .join(' ');
  }
  if (rarity === 'Rare' || rarity === 'Crafted') {
    return [item.rare_name, item.rare_name2].filter(Boolean).join(' ') || item.type_name || item.type;
  }
  if (rarity === 'Set') return item.set_name || item.type_name || item.type;
  if (rarity === 'Unique') return item.unique_name || item.type_name || item.type;
  return item.type_name || item.type;
};

/*
 * BEHAVIOR
 * Arguments: accepts an item intended for the Jewelry or Charms inventory.
 * Requirements: the parser must have populated names, quality, type, ethereal, and socket counts.
 * Returns a stable key that groups identical item variants while keeping different variants separate.
 */
export const getInventoryItemId = (item: IItem): string => {
  const sockets = item.total_nr_of_sockets || item.nr_of_items_in_sockets || 0;
  const name = getInventoryItemName(item).toLocaleLowerCase().replace(/[^a-z0-9]/gi, '');
  return `${item.type}-${name}-${item.quality}-${item.ethereal ? 'eth' : 'normal'}-${sockets}`;
};
