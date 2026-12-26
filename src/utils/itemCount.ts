import { Item } from '../@types/main.d';

/*
 * BEHAVIOR
 * Arguments: accepts an item whose copies may be distributed across save files.
 * Requirements: none beyond the item data shape.
 * Returns whether the item has multiple owned copies, regardless of where they are stored.
 */
export const hasMultipleCopies = (item: Item): boolean =>
  !!item.inSaves && Object.values(item.inSaves).reduce(
    (total, copies) => total + copies.length,
    0
  ) > 1;
