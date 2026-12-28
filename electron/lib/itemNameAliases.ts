import { silospenMapping } from './silospenMapping';
import { generatedHolyGrailSeedAliases } from './generatedHolyGrailSeedAliases';

const simplifyName = (name: string): string =>
  name.replace(/[^a-z0-9]/gi, '').toLowerCase();

const aliasCandidates = Object.entries(silospenMapping).reduce(
  (aliases, [canonicalName, parserName]) => {
    const parserId = simplifyName(parserName);
    if (!aliases.has(parserId)) {
      aliases.set(parserId, new Set<string>());
    }
    aliases.get(parserId)!.add(canonicalName);
    return aliases;
  },
  new Map<string, Set<string>>()
);

const unambiguousAliases = new Map<string, string>(
  Object.entries(generatedHolyGrailSeedAliases)
);
aliasCandidates.forEach((canonicalNames, parserId) => {
  if (canonicalNames.size === 1 && !unambiguousAliases.has(parserId)) {
    unambiguousAliases.set(parserId, Array.from(canonicalNames)[0]);
  }
});

// BEHAVIOR: Converts a non-empty unique item name from save data to the canonical
// Holy Grail item ID. It requires the bundled name mapping and returns the
// canonical ID for known spellings, or a normalized original name otherwise.
export const getCanonicalUniqueItemId = (parserName: string): string => {
  const parserId = simplifyName(parserName);
  return unambiguousAliases.get(parserId) || parserId;
};
