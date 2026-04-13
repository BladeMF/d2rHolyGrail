import { generatedHolyGrailSeedData as original } from './generatedHolyGrailSeedData';
import { generatedEthGrailSeedData } from './generatedEthGrailSeedData';
import { GrailType, HolyGrailSeed, RuneType, Settings, IEthGrailData } from '../../src/@types/main';
import { simplifyItemName } from '../../src/utils/objects';
import { runesMapping } from './runesMapping';
import { runewordsMapping } from './runewordsMapping';

function addUniqueOther(
  seed: HolyGrailSeed,
  subgroup: string,
  tier: string,
  itemNames: string[]
) {
  const other = seed.uniques.other as unknown as Record<string, Record<string, Record<string, {}>>>;
  if (!other[subgroup]) {
    other[subgroup] = {};
  }
  if (!other[subgroup][tier]) {
    other[subgroup][tier] = {};
  }
  itemNames.forEach((itemName) => {
    other[subgroup][tier][itemName] = {};
  });
}

export let runesSeed: Record<string, string> = {};
Object.keys(runesMapping).forEach((runeId: string) => {
  runesSeed[runesMapping[runeId as RuneType].name.toLowerCase()] = runeId;
})

export const runewordsSeed: { [runewordId: string]: string } = {};
Object.keys(runewordsMapping).forEach(runewordName => {
  runewordsSeed['runeword' + simplifyItemName(runewordName)] = runewordName;
})

export function getHolyGrailSeedData(settings: Settings | null, ethereal: false): HolyGrailSeed;
export function getHolyGrailSeedData(settings: Settings | null, ethereal: true): IEthGrailData;
export function getHolyGrailSeedData(settings: Settings | null, ethereal: boolean): HolyGrailSeed | IEthGrailData {
  if (ethereal === true) {
    return generatedEthGrailSeedData as IEthGrailData;
  }
  const holyGrailSeedData: HolyGrailSeed = JSON.parse(JSON.stringify(original));

  addUniqueOther(holyGrailSeedData, 'rings', 'all', [
    "Bul-Kathos' Wedding Band",
    "Wisp Projector",
  ]);

  addUniqueOther(holyGrailSeedData, 'rainbow facet (jewel)', 'level up', [
    'Rainbow Facet: Cold Level-up',
    'Rainbow Facet: Fire Level-up',
    'Rainbow Facet: Lightning Level-up',
    'Rainbow Facet: Poison Level-up',
  ]);
  addUniqueOther(holyGrailSeedData, 'rainbow facet (jewel)', 'die', [
    'Rainbow Facet: Cold Death',
    'Rainbow Facet: Fire Death',
    'Rainbow Facet: Lightning Death',
    'Rainbow Facet: Poison Death',
  ]);

  if (settings && (settings.grailType === GrailType.Each || settings.grailType === GrailType.Normal)) {
    (holyGrailSeedData.uniques.weapons as any)['throwing']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['throwing'].elite['Wraith Flight'];
    (holyGrailSeedData.uniques.weapons as any)['javelin']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['javelin'].elite['Wraithflight'];
    (holyGrailSeedData.uniques.weapons as any)['axe (2-h)']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['axe (2-h)'].elite['Ethereal Edge'];
    (holyGrailSeedData.uniques.weapons as any)['axe']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['axe'].elite['Ethereal Edge'];
    (holyGrailSeedData.uniques.weapons as any)['dagger']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['dagger'].elite['Ghostflame'];
    (holyGrailSeedData.uniques.weapons as any)['knife']?.elite && delete (holyGrailSeedData.uniques.weapons as any)['knife'].elite['Ghostflame'];
    (holyGrailSeedData.uniques.other as any)['classes']?.['assasin'] && delete (holyGrailSeedData.uniques.other as any)['classes']['assasin']['Shadow Killer'];
  }
  if (settings && settings.grailRunes) {
    holyGrailSeedData['runes'] = runesSeed;
  }
  if (settings && settings.grailRunewords) {
    holyGrailSeedData['runewords'] = runewordsSeed;
  }
  return holyGrailSeedData;
}
