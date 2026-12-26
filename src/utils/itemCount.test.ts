import { Item } from '../@types/main.d';
import { hasMultipleCopies } from './itemCount';

describe('hasMultipleCopies', () => {
  it('given_one_copy_when_checked_then_returns_false', () => {
    const item: Item = {
      name: 'Opalvein',
      type: 'rin',
      inSaves: {
        Character: [{}] as Item['inSaves'][string],
      },
    };

    expect(hasMultipleCopies(item)).toBe(false);
  });

  it('given_two_copies_in_one_save_when_checked_then_returns_true', () => {
    const item: Item = {
      name: 'Opalvein',
      type: 'rin',
      inSaves: {
        Character: [{}, {}] as Item['inSaves'][string],
      },
    };

    expect(hasMultipleCopies(item)).toBe(true);
  });

  it('given_one_copy_in_each_of_two_saves_when_checked_then_returns_true', () => {
    const item: Item = {
      name: 'Opalvein',
      type: 'rin',
      inSaves: {
        FirstCharacter: [{}] as Item['inSaves'][string],
        SecondCharacter: [{}] as Item['inSaves'][string],
      },
    };

    expect(hasMultipleCopies(item)).toBe(true);
  });
});
