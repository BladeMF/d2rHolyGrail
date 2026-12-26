import { IItem } from '@dschu012/d2s/lib/d2/types';
import {
  getInventoryItemName,
  getInventoryItemRarity,
  getItemRarity,
  isCharm,
  isNonUniqueJewelry,
} from './inventoryItems';

const createItem = (values: Partial<IItem>): IItem => values as IItem;

describe('inventory item classification', () => {
  it('given_rare_ring_when_classified_then_includes_it_as_jewelry', () => {
    expect(isNonUniqueJewelry(createItem({ type: 'rin', quality: 6 }))).toBe(true);
  });

  it('given_unique_ring_when_classified_then_excludes_it_from_jewelry', () => {
    expect(isNonUniqueJewelry(createItem({ type: 'rin', quality: 7 }))).toBe(false);
  });

  it('given_unknown_quality_when_read_then_returns_no_rarity', () => {
    expect(getItemRarity(createItem({ type: 'runeword' }))).toBeNull();
  });

  it('given_unique_charm_when_classified_then_excludes_it_from_charms', () => {
    expect(isCharm(createItem({ type: 'cm3', quality: 7 }))).toBe(false);
  });

  it('given_magic_charm_when_classified_then_includes_it_as_charm', () => {
    expect(isCharm(createItem({ type: 'cm3', quality: 4 }))).toBe(true);
  });

  it('given_rare_ring_name_when_formatted_then_preserves_rare_identity', () => {
    const item = createItem({
      type: 'rin',
      quality: 6,
      rare_name: 'Doom Coil',
      rare_name2: 'Eye',
      type_name: 'Ring',
    });

    expect(getInventoryItemName(item)).toBe('Doom Coil Eye');
    expect(getInventoryItemRarity(item)).toBe('Rare');
  });

  it('given_magic_amulet_when_formatted_then_includes_prefix_base_and_suffix', () => {
    const item = createItem({
      type: 'amu',
      quality: 4,
      magic_prefix_name: "Serpent's",
      magic_suffix_name: 'of Fortitude',
      type_name: 'Amulet',
    });

    expect(getInventoryItemName(item)).toBe("Serpent's Amulet of Fortitude");
  });
});
