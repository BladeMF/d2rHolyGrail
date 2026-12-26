import { ChangeEvent, LegacyRef, useMemo, useRef, useState } from 'react';
import { Box, Checkbox, ListItemText, MenuItem, Tabs, Tab, TextField } from '@mui/material';
import { Container, Image, Logo, ButtonPanel, MissingOnlySwitch } from './styles';
import { TabPanel } from './tab';
import SettingsPanel from '../Settings'
import { Trans, useTranslation } from 'react-i18next';
import { FileReaderResponse, GrailType, ItemNotes, Settings } from '../../@types/main.d';
import { Search } from '../Search';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';import DoneIcon from '@mui/icons-material/Done';

import { getHolyGrailSeedData } from '../../../electron/lib/holyGrailSeedData';

import dingSound from '../../../assets/ding.mp3';
import cc from '../../../assets/cc.svg';
import logo from '../../../assets/logo.svg';
import twitchIcon from '../../../assets/twitch-icon.svg';
import { Summary } from './summary';
import { Language } from './language';
import { computeStats, flattenObject, simplifyItemName } from '../../utils/objects';
import { settingsKeys } from '../../utils/defaultSettings';
import { formatAttributeName } from './attributes';
import { BasesPanel } from './bases';
import { InventoryPanel } from './inventory';

/* eslint-disable no-unused-vars */
export enum TabState {
  Statistics,
  UniqueArmor,
  UniqueWeapons,
  UniqueOther,
  Sets,
  Runes,
  Runewords,
  Jewelry,
  Charms,
  Bases,
  None
}
/* eslint-enable no-unused-vars */

export const title = (str: string): string => {
  return str.substring(0, 1).toUpperCase() + str.substring(1);
}

type ListProps = {
  fileReaderResponse: FileReaderResponse | null,
  appSettings: Settings,
  itemNotes: ItemNotes,
}

export function List({ fileReaderResponse, appSettings, itemNotes }: ListProps) {
  const [tab, setTab] = useState(TabState.Statistics);
  const [search, setSearch] = useState<string>('');
  const [attributeFilter, setAttributeFilter] = useState<string[]>([]);
  const [showAttributes, setShowAttributes] = useState(false);
  const { t } = useTranslation();

  if (fileReaderResponse === null) {
    return null;
  }
  
  const dingPlayer: LegacyRef<HTMLAudioElement> = useRef<HTMLAudioElement>(null);
  const playSound = () => {
    if (!appSettings.enableSounds) {
      return;
    }
    dingPlayer.current?.load();
    dingPlayer.current?.play();
  };

  const {
    items,
    ethItems,
    bases = {},
    jewelry = {},
    charms = {},
    stats,
    availableRunes,
  } = fileReaderResponse;
  const attributeOptions = useMemo(() => {
    const names = new Set<string>();
    [items, ethItems, bases, jewelry, charms].forEach(itemCollection => {
      Object.values(itemCollection).forEach(item => {
        Object.values(item.inSaves).forEach(itemCopies => {
          itemCopies.forEach(copy => copy.attributeNames?.forEach(name => names.add(formatAttributeName(name))));
        });
      });
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [items, ethItems, bases, jewelry, charms]);
  const hasFilter = !!search.length || attributeFilter.length > 0;
  const hasAttributeMatches = attributeFilter.length === 0 || [items, ethItems, bases, jewelry, charms].some(itemCollection =>
    Object.values(itemCollection).some(item =>
      Object.values(item.inSaves).some(copies =>
        copies.some(copy => copy.attributeNames?.some(attribute =>
          attributeFilter.includes(formatAttributeName(attribute))
        ))
      )
    )
  );

  const holyGrailSeedData = useMemo(
    () => getHolyGrailSeedData(appSettings, false),
    [
      appSettings.grailRunes,
      appSettings.grailRunewords,
      appSettings.grailType,
    ]
  );
  const ethGrailSeedData = useMemo(
    () => getHolyGrailSeedData(appSettings, true),
    []
  );
  const all = flattenObject(holyGrailSeedData);
  Object.keys(items).forEach((name) =>
  {
    
  });
  const holyGrailStats = useMemo(
    () => computeStats(items, ethItems, holyGrailSeedData, ethGrailSeedData, appSettings, playSound),
    [
      items,
      ethItems,
      holyGrailSeedData,
      appSettings.grailType,
      appSettings.grailRunes,
      appSettings.grailRunewords,
      appSettings.gameMode,
      appSettings.gameVersion,
    ]
  ) ;

  const handleOnlyMissing = (event: ChangeEvent<HTMLInputElement>, checked: boolean) => {
    window.Main.saveSetting(settingsKeys.onlyMissing, checked);
  }

  return (
    <Container>
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <ButtonPanel>
          <Search
            onSearch={(text: string) => {
              setSearch(text);
            }}
          />
          {attributeOptions.length > 0 && (
            <TextField
              select
              size="small"
              label={t("Attribute filter")}
              SelectProps={{
                multiple: true,
                renderValue: (selected) => (selected as string[]).join(', '),
              }}
              value={attributeFilter}
              onChange={(event) => {
                const value = event.target.value;
                setAttributeFilter(typeof value === 'string' ? value.split(',') : value);
              }}
              sx={{ minWidth: 210 }}
            >
              {attributeOptions.map(name => (
                <MenuItem key={name} value={name}>
                  <Checkbox checked={attributeFilter.includes(name)} />
                  <ListItemText primary={t(name)} />
                </MenuItem>
              ))}
            </TextField>
          )}
          <FormControlLabel
            sx={{ ml: 0, mr: 1, whiteSpace: 'nowrap' }}
            control={
              <Switch
                size="small"
                checked={showAttributes}
                onChange={(_, checked) => setShowAttributes(checked)}
              />
            }
            label={<small><Trans>Show attributes</Trans></small>}
          />
          <Summary
            fileReaderResponse={fileReaderResponse}
            appSettings={appSettings}
            holyGrailStats={holyGrailStats}
            itemNotes={itemNotes}
          />
          <Language />
          <SettingsPanel appSettings={appSettings} />
        </ButtonPanel>
        <Logo>
          <Image
            src={logo}
            alt=""
          />
          <h1>{t('Holy Grail')}</h1>
          <h6>
            {t('by')}&nbsp;
            <a href="#" onClick={() => window.Main.openUrl('https://www.twitch.tv/nadinwins')}>
              NadinWins<img src={twitchIcon} alt="Twitch" />
            </a>
          </h6>
        </Logo>
        {tab !== TabState.None && !hasFilter ?
          <Tabs
            value={tab}
            onChange={(_, value) => { setTab(value); }}
            variant="scrollable"
            scrollButtons="auto"
          >
            <Tab value={TabState.Statistics} label={t("Statistics")} />
            <Tab value={TabState.UniqueArmor} label={t("Unique armor")} />
            <Tab value={TabState.UniqueWeapons} label={t("Unique weapons")} />
            <Tab value={TabState.UniqueOther} label={t("Unique other")} />
            {appSettings.grailType !== GrailType.Ethereal &&
              [
                <Tab value={TabState.Sets} label={t("Sets")} key="sets" />,
                appSettings.grailRunes && <Tab value={TabState.Runes} label={t("Runes")} key="runes" />,
                appSettings.grailRunewords && <Tab value={TabState.Runewords} label={t("Runewords")} key="runewords" />,
              ]
            }
            <Tab value={TabState.Jewelry} label={t("Jewelry")} />
            <Tab value={TabState.Charms} label={t("Charms")} />
            <Tab value={TabState.Bases} label={t("Bases")} />
          </Tabs> 
        : null}
      </Box>
      {![TabState.Statistics, TabState.Jewelry, TabState.Charms, TabState.Bases].includes(tab)
        && attributeFilter.length === 0 && <MissingOnlySwitch>
        <FormControlLabel
          style={{ opacity: 0.7, paddingTop: 10 }}
          control={<Switch size='small' onChange={handleOnlyMissing} checked={appSettings.onlyMissing} />}
          label={<small><Trans>Only missing items</Trans></small>}
        />
      </MissingOnlySwitch>}
      {attributeFilter.length > 0 && !hasAttributeMatches &&
        <Box sx={{ p: 3, pt: 5 }}>
          <Trans>No items have the selected attribute</Trans>
        </Box>
      }
      {(hasFilter || tab === TabState.Statistics) && <TabPanel
        value={hasFilter ? TabState.None : tab}
        index={TabState.Statistics}
        player={items}
        ethPlayer={ethItems}
        stats={stats}
        search=""
        attributeFilter={[]}
        appSettings={appSettings}
        holyGrailStats={holyGrailStats}
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.Jewelry) && <InventoryPanel
        items={jewelry}
        hidden={!hasFilter && tab !== TabState.Jewelry}
        search={search}
        attributeFilter={attributeFilter}
        emptyMessage="No non-unique jewelry found"
        panelId="jewelry-tabpanel"
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.Charms) && <InventoryPanel
        items={charms}
        hidden={!hasFilter && tab !== TabState.Charms}
        search={search}
        attributeFilter={attributeFilter}
        emptyMessage="No charms found"
        panelId="charms-tabpanel"
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.Bases) && <BasesPanel
        bases={bases}
        hidden={!hasFilter && tab !== TabState.Bases}
        search={search}
        attributeFilter={attributeFilter}
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.UniqueArmor) && <TabPanel
        value={hasFilter ? TabState.UniqueArmor : tab}
        index={TabState.UniqueArmor}
        ethItems={ethGrailSeedData.uniques.armor}
        items={holyGrailSeedData.uniques.armor}
        player={items}
        ethPlayer={ethItems}
        search={search}
        attributeFilter={attributeFilter}
        appSettings={appSettings}
        holyGrailStats={holyGrailStats}
        itemNotes={itemNotes}
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.UniqueWeapons) && <TabPanel
        value={hasFilter ? TabState.UniqueWeapons : tab}
        index={TabState.UniqueWeapons}
        ethItems={ethGrailSeedData.uniques.weapons}
        items={holyGrailSeedData.uniques.weapons}
        player={items}
        ethPlayer={ethItems}
        search={search}
        attributeFilter={attributeFilter}
        appSettings={appSettings}
        holyGrailStats={holyGrailStats}
        itemNotes={itemNotes}
        showAttributes={showAttributes}
      />}
      {(hasFilter || tab === TabState.UniqueOther) && <TabPanel
        value={hasFilter ? TabState.UniqueOther : tab}
        index={TabState.UniqueOther}
        ethItems={ethGrailSeedData.uniques.other}
        items={holyGrailSeedData.uniques.other}
        player={items}
        ethPlayer={ethItems}
        search={search}
        attributeFilter={attributeFilter}
        appSettings={appSettings}
        holyGrailStats={holyGrailStats}
        itemNotes={itemNotes}
        showAttributes={showAttributes}
      />}
      {appSettings.grailType !== GrailType.Ethereal &&
        <>
          {(hasFilter || tab === TabState.Sets) && <TabPanel
            value={hasFilter ? TabState.Sets : tab}
            index={TabState.Sets}
            sets={holyGrailSeedData.sets}
            player={items}
            ethPlayer={{}}
            search={search}
            attributeFilter={attributeFilter}
            appSettings={appSettings}
            holyGrailStats={holyGrailStats}
            itemNotes={itemNotes}
            showAttributes={showAttributes}
          />}
          {(hasFilter || tab === TabState.Runes) && <TabPanel
            value={hasFilter ? TabState.Runes : tab}
            index={TabState.Runes}
            runes={holyGrailSeedData.runes}
            player={items}
            ethPlayer={{}}
            search={search}
            attributeFilter={attributeFilter}
            appSettings={appSettings}
            holyGrailStats={holyGrailStats}
            itemNotes={itemNotes}
            availableRunes={availableRunes}
            showAttributes={showAttributes}
          />}
          {(hasFilter || tab === TabState.Runewords) && <TabPanel
            value={hasFilter ? TabState.Runewords : tab}
            index={TabState.Runewords}
            runewords={holyGrailSeedData.runewords}
            runes={holyGrailSeedData.runes}
            player={items}
            ethPlayer={{}}
            search={search}
            attributeFilter={attributeFilter}
            appSettings={appSettings}
            holyGrailStats={holyGrailStats}
            itemNotes={itemNotes}
            showAttributes={showAttributes}
          />}
        </>
      }
      {(tab == TabState.Runes || tab == TabState.Runewords) && <div style={{ opacity: 0.3, paddingTop: 20 }}>
        <a href="http://creativecommons.org/licenses/by/3.0/" style={{ color: '#eee' }}>
          <img src={cc} alt="" style={{ width: 20, verticalAlign: "bottom"}} />
        </a>
        &nbsp;
        <Trans>Rune icons from</Trans>
        &nbsp;
        <a href="https://www.deviantart.com/buckethelm" style={{ color: '#eee' }}>BucketHelm</a>
      </div>}
      <audio preload='auto' ref={dingPlayer} style={{ display: 'none' }}>
        <source src={dingSound} type="audio/mpeg" />
      </audio>
    </Container>
  );
}