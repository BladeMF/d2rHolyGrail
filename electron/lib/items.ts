import { dialog } from 'electron';
import * as d2s from '@dschu012/d2s';
import * as d2stash from '@dschu012/d2s/lib/d2/stash';
import { constants as constants96 } from '@dschu012/d2s/lib/data/versions/96_constant_data';
import { constants as constants99 } from '@dschu012/d2s/lib/data/versions/99_constant_data';
import { constants as constants105 } from '@dschu012/d2s/lib/data/versions/105_constant_data';
import { existsSync, promises } from 'fs';
import { basename, extname, join, resolve, sep } from 'path';
import { IpcMainEvent } from 'electron/renderer';
import { readdirSync } from 'original-fs';
import { AvailableRunes, FileReaderResponse, GameMode, GrailType, InventoryItems, Item, ItemDetails, ItemNotes, ItemsInSaves, RuneType } from '../../src/@types/main.d';
import storage from 'electron-json-storage';
import chokidar, { FSWatcher } from 'chokidar';
import { getHolyGrailSeedData, runesSeed } from './holyGrailSeedData';
import { buildFlattenObjectCacheKey, flattenObject, isRune, simplifyItemName } from '../../src/utils/objects';
import { eventToReply, setEventToReply } from '../main';
import settingsStore from './settings';
import { updateDataToListeners } from './stream';
import { runesMapping } from './runesMapping';
import { getSaveGamesFolder } from 'platform-folders';
import { getCanonicalUniqueItemId } from './itemNameAliases';
import {
  getInventoryItemCategory,
  getInventoryItemId,
  getInventoryItemName,
  getInventoryItemRarity,
  getItemRarity,
  isCharm,
  isInventoryItem,
  isNonUniqueJewelry,
} from './inventoryItems';
const { readFile } = promises;

const NORMAL_QUALITY = 2;

const isNormalBase = (item: d2s.types.IItem): boolean => {
  return item.quality === NORMAL_QUALITY
    && item.type_id >= 1
    && item.type_id <= 3
    && !!item.type_name
    && !item.runeword_name;
}

const createSavedItem = (item: d2s.types.IItem): ItemDetails => {
  const displayedAttributes = item.displayed_combined_magic_attributes ||
    [
      ...(item.displayed_magic_attributes || []),
      ...(item.displayed_runeword_attributes || []),
    ];
  return {
    ethereal: !!item.ethereal,
    ilevel: item.level,
    socketed: !!item.socketed,
    identified: !!item.identified,
    personalizedName: item.personalized_name || null,
    quality: item.item_quality == null ? null : ['Normal', 'Exceptional', 'Elite'][item.item_quality],
    baseName: item.type_name || item.type || null,
    defense: item.defense_rating || null,
    maxDurability: item.max_durability || null,
    currentDurability: item.current_durability || null,
    requiredStrength: item.reqstr || null,
    requiredDexterity: item.reqdex || null,
    sockets: item.total_nr_of_sockets || item.nr_of_items_in_sockets || null,
    socketedItems: (item.socketed_items || []).map(socketedItem => socketedItem.unique_name || socketedItem.set_name || socketedItem.type_name || socketedItem.type),
    rarity: getItemRarity(item),
    damage: item.base_damage ? {
      min: item.base_damage.mindam || null,
      max: item.base_damage.maxdam || null,
      twoHandMin: item.base_damage.twohandmindam || null,
      twoHandMax: item.base_damage.twohandmaxdam || null,
    } : null,
    magicAttributes: Array.from(new Set(
      displayedAttributes
        .filter(attribute => attribute.visible !== false)
        .map(attribute => attribute.description)
        .filter(Boolean)
    )),
    attributeNames: Array.from(new Set(
      displayedAttributes
        .filter(attribute => attribute.visible !== false)
        .map(attribute => attribute.name)
        .filter(Boolean)
    )),
  };
}

const addSavedItem = (
  collection: ItemsInSaves,
  itemName: string,
  itemType: string,
  saveName: string,
  savedItem: ItemDetails
) => {
  if (!collection[itemName]) {
    collection[itemName] = {
      name: itemName,
      inSaves: {},
      type: itemType,
    };
  }
  if (!collection[itemName].inSaves[saveName]) {
    collection[itemName].inSaves[saveName] = [];
  }
  collection[itemName].inSaves[saveName].push(savedItem);
}

const addInventoryItem = (
  collection: InventoryItems,
  item: d2s.types.IItem,
  saveName: string,
  savedItem: ItemDetails
) => {
  const itemId = getInventoryItemId(item);
  if (!collection[itemId]) {
    collection[itemId] = {
      name: getInventoryItemName(item),
      baseName: item.type_name || item.type,
      type: item.type,
      category: getInventoryItemCategory(item),
      ethereal: !!item.ethereal,
      sockets: savedItem.sockets || 0,
      rarity: getInventoryItemRarity(item),
      inSaves: {},
    };
  }
  if (!collection[itemId].inSaves[saveName]) {
    collection[itemId].inSaves[saveName] = [];
  }
  collection[itemId].inSaves[saveName].push(savedItem);
}

class ItemsStore {
  currentData: FileReaderResponse;
  fileWatcher: FSWatcher | null;
  watchPath: string | null;
  filesChanged: boolean;
  readingFiles: boolean;
  itemNotes: ItemNotes | null;

  constructor() {
    this.currentData = {
      items: {},
      ethItems: {},
      bases: {},
      jewelry: {},
      charms: {},
      stats: {},
      availableRunes: {},
    };
    this.fileWatcher = null;
    this.watchPath = null;
    this.filesChanged = false;
    this.readingFiles = false;
    this.itemNotes = null;
    setInterval(this.tickReader, 500);
    try { d2s.getConstantData(96); } catch (e) { d2s.setConstantData(96, constants96); }
    try { d2s.getConstantData(97); } catch (e) { d2s.setConstantData(97, constants96); }
    try { d2s.getConstantData(98); } catch (e) { d2s.setConstantData(98, constants96); }
    try { d2s.getConstantData(99); } catch (e) { d2s.setConstantData(99, constants99); }
    try { d2s.getConstantData(0); } catch (e) { d2s.setConstantData(0, constants96); }
    try { d2s.getConstantData(1); } catch (e) { d2s.setConstantData(1, constants96); }
    try { d2s.getConstantData(2); } catch (e) { d2s.setConstantData(2, constants96); }
    try { d2s.getConstantData(105); } catch (e) { d2s.setConstantData(105, constants105); }
  }

  getItems = () => {
    return this.currentData;
  }

  // used only in manual selection mode
  fillInAvailableRunes = () => {
    // filling in all the runes into the "available runes"
    this.currentData.availableRunes = Object.keys(this.currentData.items).reduce(
      (acc: AvailableRunes, itemKey: string) => {
        const item = this.currentData.items[itemKey];
        if (runesSeed[itemKey]) {
          acc[itemKey] = item;
        }
        return acc;
      },
      {} as AvailableRunes
    );
  }

  loadManualItems = () => {
    const data = (storage.getSync('manualItems') as FileReaderResponse);
    if (!data.items) {
      storage.set('manualItems', { items: {}, ethItems: {}, bases: {}, jewelry: {}, charms: {}, stats: {} }, (err) => {
        if (err) {
          console.log(err);
        }
      });
      this.currentData = { items: {}, ethItems: {}, bases: {}, jewelry: {}, charms: {}, stats: {}, availableRunes: {} }
    } else {
      // for compatibility with older manual items format
      if (!data.ethItems) {
        data.ethItems = {};
      }
      if (!data.bases) {
        data.bases = {};
      }
      if (!data.jewelry) {
        data.jewelry = {};
      }
      if (!data.charms) {
        data.charms = {};
      }
      // filling in the "inSaves" information that is missing in older format
      Object.keys(this.currentData.items).forEach((key) => {
        if (!this.currentData.items[key].inSaves) {
          this.currentData.items[key] = this.createManualItem(1);
        }
      })
      Object.keys(this.currentData.ethItems).forEach((key) => {
        if (!this.currentData.ethItems[key].inSaves) {
          this.currentData.ethItems[key] = this.createManualItem(1);
        }
      })

      this.currentData = data;
      this.fillInAvailableRunes();
    }
  }

  saveManualItem = (itemId: string, count: number) => {
    if (count > 0) {
      this.currentData.items[itemId] = this.createManualItem(count);
    } else if (this.currentData.items[itemId]) {
      delete (this.currentData.items[itemId]);
    }
    storage.set('manualItems', this.currentData, (err) => {
      if (err) {
        console.log(err);
      }
    });
  }

  saveManualEthItem = (itemId: string, count: number) => {
    if (count > 0) {
      this.currentData.ethItems[itemId] = this.createManualItem(count);
    } else if (this.currentData.ethItems[itemId]) {
      delete (this.currentData.ethItems[itemId]);
    }
    storage.set('manualItems', this.currentData, (err) => {
      if (err) {
        console.log(err);
      }
    });
  }

  createManualItem = (count: number) => {
    return <Item>{
      inSaves: {
        "Manual entry": new Array(count).fill(<ItemDetails>{}),
      },
      name: '',
      type: '',
    };
  }

  getItemNotes = async (): Promise<ItemNotes> => {
    if (!!this.itemNotes) {
      return this.itemNotes;
    }
    this.itemNotes = await new Promise((resolve, reject) => {
      storage.get('itemNotes', (err, data) => {
        if (err) reject(err);
        resolve(data as ItemNotes);
      });
    });
    return this.itemNotes || {};
  }

  setItemNote = async (itemName: string, note: string): Promise<ItemNotes> => {
    if (!this.itemNotes) {
      await this.getItemNotes();
    }
    if (this.itemNotes) {
      this.itemNotes[itemName] = note;
      storage.set('itemNotes', this.itemNotes, (err) => {
        if (err) {
          console.log(err);
        }
      });
    }
    return this.itemNotes || {};
  }

  openAndParseSaves = (event: IpcMainEvent) => {
    return dialog.showOpenDialog({
      defaultPath: getSaveGamesFolder(),
      title: "Select Diablo 2 / Diablo 2 Resurrected save folder",
      message: "Select Diablo 2 / Diablo 2 Resurrected save folder",
      properties: ['openDirectory', 'openFile'],
      filters: [
        { name: "Diablo 2 Save Files", extensions: ["d2s", "d2x", "sss", "d2i"] },
      ]
    }).then((result) => {
      if (result.filePaths[0]) {
        const path = result.filePaths[0];
        event.reply('openFolderWorking', null);
        this.parseSaves(event, path, true);
      } else {
        event.reply('openFolder', null);
      }
    }).catch((e) => {
      console.log(e);
    });
  };

  prepareChokidarGlobe = (filename: string): string => {
    if (filename.length < 2) {
      return filename;
    }
    const resolved = resolve(filename);
    return resolved.substring(0, 1) + resolved.substring(1).split(sep).join('/') + '/*.{d2s,sss,d2x,d2i}';
  }

  filterFilePaths = (paths: string[]) => {
    const settings = settingsStore.getSettings();
    const filters = settings.saveFilters.split(' ').map(f => f.toLowerCase());

    // if there aren't any filters, just return the paths
    if (filters.length === 0) {
      return paths;
    }

    const mustInclude = filters.filter(f => !f.startsWith('!'));
    const mustNotInclude = filters.filter(f => f.startsWith('!'));

    return paths.filter(path =>
      mustInclude.some(f => basename(path).toLowerCase().includes(f)) &&
      !mustNotInclude.some(f => basename(path).toLowerCase().includes(f))
    );
  }

  parseSaves = async (event: IpcMainEvent, path: string, userRequested: boolean, playSounds: boolean = false) => {
    const results: FileReaderResponse = {
      items: {},
      ethItems: {},
      bases: {},
      jewelry: {},
      charms: {},
      stats: {},
      availableRunes: {}
    };

    const unfilteredFiles = readdirSync(path).filter(file => (['.d2s', '.sss', '.d2x', '.d2i'].indexOf(extname(file).toLowerCase()) !== -1));
    // apply filters if any are configured in the settings
    const files = this.filterFilePaths(unfilteredFiles);

    if (!eventToReply) {
      setEventToReply(event);
    }

    if (files.length) {
      // if no file watcher is active
      if (!this.fileWatcher) {
        this.watchPath = path;
        this.fileWatcher = chokidar.watch(this.prepareChokidarGlobe(this.watchPath), {
          followSymlinks: false,
          ignoreInitial: true,
          depth: 0,
        }).on('all', () => {
          this.filesChanged = true;
        });
      }
      // if file watcher is enabled, and directory changed
      if (this.fileWatcher && this.watchPath && this.watchPath !== path) {
        this.fileWatcher.unwatch(this.prepareChokidarGlobe(this.watchPath)).add(this.prepareChokidarGlobe(path));
        this.watchPath = path;
      }
    }

    // prepare item list
    const settings = settingsStore.getSettings();
    const flatItems = flattenObject(getHolyGrailSeedData(settings, false), buildFlattenObjectCacheKey('all', settings));
    const ethFlatItems = flattenObject(getHolyGrailSeedData(settings, true), 'ethall');
    const erroringSaves: string[] = [];

    const promises = files.map((file) => {
      const saveName = basename(file).replace(".d2s", "").replace(".sss", "").replace(".d2x", "").replace(".d2i", "");
      return readFile(join(path, file))
        .then((buffer) => this.parseSave(saveName, buffer, extname(file).toLowerCase()))
        .then((result) => {
          results.stats[saveName] = 0;
          result.forEach((item) => {
            if (isNormalBase(item)) {
              const savedItem = createSavedItem(item);
              const sockets = savedItem.sockets || 0;
              const baseId = `${item.type}-${item.ethereal ? 'eth' : 'normal'}-${sockets}`;
              if (!results.bases[baseId]) {
                results.bases[baseId] = {
                  name: item.type_name || item.type,
                  type: item.type,
                  category: item.categories?.[0] || item.type,
                  ethereal: !!item.ethereal,
                  sockets,
                  rarity: 'Normal',
                  baseName: item.type_name || item.type,
                  inSaves: {},
                };
              }
              if (!results.bases[baseId].inSaves[saveName]) {
                results.bases[baseId].inSaves[saveName] = [];
              }
              results.bases[baseId].inSaves[saveName].push(savedItem);
              results.stats[saveName] = (results.stats[saveName] || 0) + 1;
              return;
            }
            if (isInventoryItem(item)) {
              const savedItem = createSavedItem(item);
              if (isNonUniqueJewelry(item)) {
                addInventoryItem(results.jewelry, item, saveName, savedItem);
              }
              if (isCharm(item)) {
                addInventoryItem(results.charms, item, saveName, savedItem);
              }
            }
            // || item.rare_name?.concat("-", item.rare_name2)
            let name = item.unique_name || item.set_name || '';
            if (item.unique_name) {
              name = getCanonicalUniqueItemId(item.unique_name);
            } else {
              name = name.toLowerCase().replace(/[^a-z0-9]/gi, '');
            }
            if (name.indexOf('rainbowfacet') !== -1) {
              let type = '';
              let skill = '';
              item.magic_attributes.forEach((attr) => {
                if (attr.name === 'item_skillondeath') { type = 'death' }
                if (attr.name === 'item_skillonlevelup') { type = 'levelup' }
                if (attr.name === 'passive_cold_mastery') { skill = 'cold' }
                if (attr.name === 'passive_pois_mastery') { skill = 'poison' }
                if (attr.name === 'passive_fire_mastery') { skill = 'fire' }
                if (attr.name === 'passive_ltng_mastery') { skill = 'lightning' }
              })
              name = name + skill + type;
            } else if (isRune(item)) {
              name = runesMapping[item.type as RuneType].name.toLowerCase();
            } else if (item.type === 'runeword') {
              name = item.runeword_name;
            } else if (!flatItems[name] && (item.ethereal && !ethFlatItems[name])) {
              return;
            } else if (name === '') {
              if (isInventoryItem(item)) {
                results.stats[saveName] = (results.stats[saveName] || 0) + 1;
              }
              return;
            };
            const savedItem = createSavedItem(item);
            let key: 'items' | 'ethItems' = settings.grailType === GrailType.Each && savedItem.ethereal ? 'ethItems' : 'items';
            addSavedItem(results[key], name, item.type, saveName, savedItem);
            if (isRune(item) && !item.socketed) {
              if (results.availableRunes[name]) {
                if (!results.availableRunes[name].inSaves[saveName]) {
                  results.availableRunes[name].inSaves[saveName] = [];
                }
                results.availableRunes[name].inSaves[saveName].push(savedItem);
              } else {
                results.availableRunes[name] = {
                  name,
                  inSaves: {},
                  type: item.type,
                }
                results.availableRunes[name].inSaves[saveName] = [savedItem];
              }
            }
            results.stats[saveName] = (results.stats[saveName] || 0) + 1;
          });
        })
        .catch((e) => {
          console.log("ERROR", e);
          erroringSaves.push(saveName);
          results.stats[saveName] = null;
        })
    });
    return Promise.all(promises).then(() => {
      if (userRequested && path && path !== '') {
        settingsStore.saveSetting('saveDir', path);
      }
      if (erroringSaves.length) {
        event.reply('errorReadingSaveFile', erroringSaves);
      }
      event.reply('openFolder', results);
      this.currentData = results;
      updateDataToListeners();
    });
  }

  parseSave = async (saveName: string, content: Buffer, extension: string): Promise<d2s.types.IItem[]> => {
    const items: d2s.types.IItem[] = [];

    const parseItems = (itemList: d2s.types.IItem[], isEmbed: boolean = false) => {
      const settings = settingsStore.getSettings();
      itemList.forEach((item) => {
        if (isNormalBase(item) || isInventoryItem(item)) {
          items.push(item);
        } else if (item.unique_name || item.set_name || item.rare_name || item.rare_name2) {
          items.push(item);
        }
        if (isRune(item) && runesMapping[item.type as RuneType]) {
          if (isEmbed) {
            item.socketed = 1; // the "socketed" in Rune item types will indicated that *it* sits inside socket
          }
          items.push(item);
        }
        // search socketed items if they haven't been turned off in settings
        if (settings.includeSocketed && item.socketed_items && item.socketed_items.length) {
          parseItems(item.socketed_items, true);
        }
        if (item.runeword_name) {
          // super funny bug in d2s parser :D
          if (item.runeword_name === 'Love') {
            item.runeword_name = 'Lore';
          }
          // we push Runewords as "items" for easier displaying in a list
          const newItem = <d2s.types.IItem>{
            runeword_name: "runeword" + simplifyItemName(item.runeword_name),
            type: "runeword",
          };
          items.push(newItem);
        }
      });
    }

    const parseD2S = (response: d2s.types.ID2S) => {
      const settings = settingsStore.getSettings()
      if (settings.gameMode === GameMode.Softcore && response.header.status.hardcore) {
        return [];
      }
      if (settings.gameMode === GameMode.Hardcore && !response.header.status.hardcore) {
        return [];
      }
      const items = response.items || [];
      const mercItems = response.merc_items || [];
      const corpseItems = response.corpse_items || [];
      const itemList = [
        ...items,
        ...mercItems,
        ...corpseItems,
      ]
      parseItems(itemList);
    };

    const parseStash = (response: d2s.types.IStash) => {
      const settings = settingsStore.getSettings()
      if (settings.gameMode === GameMode.Softcore && saveName.toLowerCase().includes('hardcore')) {
        return [];
      }
      if (settings.gameMode === GameMode.Hardcore && saveName.toLowerCase().includes('softcore')) {
        return [];
      }
      response.pages.forEach(page => {
        parseItems(page.items);
      });
    }

    switch (extension) {
      case '.sss':
      case '.d2x':
        await d2stash.read(content).then((response) => {
          response.hardcore === saveName.toLowerCase().includes('hardcore');
          parseStash(response);
        });
        break;
      case '.d2i':
        await d2stash.read(content).then(parseStash);
        break;
      default:
        await d2s.read(content).then(parseD2S);
    }
    return items;
  };

  readFilesUponStart = async (event: IpcMainEvent) => {
    const saveDir = settingsStore.getSetting('saveDir');
    if (saveDir && existsSync(saveDir)) {
      this.parseSaves(event, saveDir, false);
    } else {
      event.reply('noDirectorySelected', null);
    }
  }

  tickReader = async () => {
    const settings = settingsStore.getSettings();
    if (eventToReply && this.watchPath && this.filesChanged && !this.readingFiles && settings.gameMode !== GameMode.Manual) {
      console.log('re-reading files!');
      this.readingFiles = true;
      this.filesChanged = false;
      await this.parseSaves(eventToReply, this.watchPath, false, true);
      this.readingFiles = false;
    }
  }

  shutdown = async () => {
    if (this.fileWatcher) {
      await this.fileWatcher.close();
    }
  }
}

const itemsStore = new ItemsStore();
export default itemsStore;
