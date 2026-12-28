import { getCanonicalUniqueItemId } from './itemNameAliases';

describe('item name aliases', () => {
  it.each([
    ['The Atlantian', 'theatlantean'],
    ['The Chieftan', 'thechieftain'],
    ['The Humongous', 'humongous'],
    ['Mindrend', 'skullsplitter'],
    ['Krintizs Skewer', 'skewerofkrintiz'],
    ['Irices Shard', 'spectralshard'],
    ["Pompe's Wrath", 'pompeiiswrath'],
  ])('maps %s to the canonical Holy Grail ID %s', (parserName, expectedId) => {
    expect(getCanonicalUniqueItemId(parserName)).toBe(expectedId);
  });

  it('leaves ambiguous Rainbow Facet names for attribute-specific matching', () => {
    expect(getCanonicalUniqueItemId('Rainbow Facet')).toBe('rainbowfacet');
  });

  it('normalizes names without known aliases', () => {
    expect(getCanonicalUniqueItemId("The Grandfather")).toBe('thegrandfather');
  });
});
