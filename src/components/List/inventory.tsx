import { Box, Chip, Grid, List, ListItem, ListItemButton, ListItemText, Tooltip, Typography } from '@mui/material';
import { grey } from '@mui/material/colors';
import { MouseEvent, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { InventoryItem, InventoryItems } from '../../@types/main.d';
import { countInSaves } from '../../utils/objects';
import { formatAttributeName } from './attributes';
import { OwnedItemDetails, OwnedItemsSelection } from './popup';

type InventoryPanelProps = {
  items: InventoryItems,
  hidden: boolean,
  search: string,
  attributeFilter?: string[],
  emptyMessage: string,
  panelId: string,
  showRarity?: boolean,
  showAttributes?: boolean,
}

type InventoryGroup = {
  category: string,
  items: InventoryItem[],
}

const rarityColors: {[rarity: string]: string} = {
  Low: grey[500],
  Normal: grey[400],
  Superior: '#a8b7c5',
  Magic: '#8ea7ff',
  Set: '#75c875',
  Rare: '#f0d36a',
  Unique: '#cda968',
  Crafted: '#e49b55',
};

const simplifySearch = (value: string): string => value.toLocaleLowerCase().trim();
const formatTitle = (value: string): string => value.substring(0, 1).toUpperCase() + value.substring(1);
const hasSelectedAttribute = (item: InventoryItem, attributeFilter: string[]): boolean =>
  attributeFilter.length === 0 || Object.values(item.inSaves).some(copies =>
    copies.some(copy => copy.attributeNames?.some(attribute =>
      attributeFilter.includes(formatAttributeName(attribute))
    ))
  );

const getItemAttributeSummary = (item: InventoryItem): string[] =>
  Array.from(new Set(
    Object.values(item.inSaves).flatMap(copies =>
      copies.flatMap(copy => copy.magicAttributes || [])
    )
  ));

const groupInventoryItems = (
  items: InventoryItems,
  search: string,
  attributeFilter: string[],
  translate: (key: string) => string
): InventoryGroup[] => {
  const searchText = simplifySearch(search);
  const groups = Object.values(items).reduce((result: {[category: string]: InventoryItem[]}, item) => {
    const attributeText = getItemAttributeSummary(item).join(' ');
    const searchableText = simplifySearch(
      `${translate(item.name)} ${translate(item.baseName || item.type)} ${translate(item.category)} ${translate(item.rarity)} ${attributeText}`
    );
    if (searchText && !searchableText.includes(searchText)) return result;
    if (!hasSelectedAttribute(item, attributeFilter)) return result;
    if (!result[item.category]) result[item.category] = [];
    result[item.category].push(item);
    return result;
  }, {});

  return Object.keys(groups)
    .sort((left, right) => translate(left).localeCompare(translate(right)))
    .map(category => ({
      category,
      items: groups[category].sort((left, right) =>
        translate(left.rarity).localeCompare(translate(right.rarity))
        || translate(left.name).localeCompare(translate(right.name))
        || left.sockets - right.sockets
        || Number(left.ethereal) - Number(right.ethereal)
      ),
    }));
};

/*
 * BEHAVIOR
 * Arguments: accepts grouped inventory entries, visibility, text and attribute filters,
 * an empty-state message, and a unique accessibility identifier.
 * Requirements: none beyond the rendered React/i18n application.
 * Shows matching items in three columns and opens all matching copies' stats on click or right-click.
 */
export function InventoryPanel({
  items,
  hidden,
  search,
  attributeFilter = [],
  emptyMessage,
  panelId,
  showRarity = true,
  showAttributes = false,
}: InventoryPanelProps) {
  const { t } = useTranslation();
  const [ownedItemsSelection, setOwnedItemsSelection] = useState<OwnedItemsSelection | null>(null);
  const [selectedItemName, setSelectedItemName] = useState('');
  const groups = useMemo(
    () => groupInventoryItems(items, search, attributeFilter, key => t(key)),
    [items, search, attributeFilter, t]
  );
  const showItemDetails = (event: MouseEvent<HTMLDivElement>, item: InventoryItem) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedItemName(t(item.name));
    setOwnedItemsSelection({
      entries: Object.entries(item.inSaves).map(([saveFile, copies]) => ({
        saveFile,
        ethereal: item.ethereal,
        items: copies,
      })),
    });
  };

  return (
    <div role="tabpanel" hidden={hidden} id={panelId} style={{ height: '100%' }}>
      {!hidden && (
        <Box sx={{ p: 3, pt: 0 }}>
          {groups.length === 0 && (
            <Box sx={{ p: 3, pt: 5 }}>
              <Trans>{emptyMessage}</Trans>
            </Box>
          )}
          {groups.map(group => (
            <div key={group.category}>
              <Typography variant="h6" gutterBottom mt={2} component="div">
                {t(formatTitle(group.category))}
              </Typography>
              <Grid container spacing={2}>
                {group.items.map(item => {
                  const itemCount = countInSaves(item);
                  const attributes = getItemAttributeSummary(item);
                  const subtitle = showAttributes
                    ? <Box>
                      {attributes.map(attribute => (
                        <Typography key={attribute} variant="body2" fontSize={12} lineHeight={1.25} color={grey[600]}>
                          {attribute}
                        </Typography>
                      ))}
                      {item.ethereal && (
                        <Typography variant="body2" fontSize={12} lineHeight={1.25}>
                          {t('Ethereal')}
                        </Typography>
                      )}
                    </Box>
                    : [
                      item.baseName && item.baseName !== item.name ? t(item.baseName) : null,
                      item.ethereal ? t('Ethereal') : null,
                    ].filter(Boolean).join(' · ');
                  return (
                    <Grid
                      item
                      md={4}
                      xs={12}
                      key={`${item.type}-${item.rarity}-${item.name}-${item.ethereal}-${item.sockets}`}
                      onClick={event => showItemDetails(event, item)}
                      onContextMenu={event => showItemDetails(event, item)}
                    >
                      <List sx={{ width: '100%', bgcolor: 'background.paper' }}>
                        <ListItem disablePadding style={{ color: grey[400] }}>
                          <ListItemButton>
                            <ListItemText
                              primary={t(item.name)}
                              secondary={subtitle}
                              secondaryTypographyProps={{ fontSize: 12, lineHeight: 1.25, color: grey[600] }}
                            />
                            {itemCount > 1 && <span style={{ marginRight: 12, fontSize: 12 }}>x{itemCount}</span>}
                            {showRarity && (
                              <Chip
                                size="small"
                                label={t(item.rarity)}
                                sx={{ mr: item.sockets > 0 ? 1 : 0, color: rarityColors[item.rarity] || grey[300] }}
                              />
                            )}
                            {item.sockets > 0 && (
                              <Tooltip title={t('Sockets')}>
                                <Chip
                                  size="small"
                                  label={item.sockets}
                                  aria-label={`${t('Sockets')}: ${item.sockets}`}
                                />
                              </Tooltip>
                            )}
                          </ListItemButton>
                        </ListItem>
                      </List>
                    </Grid>
                  );
                })}
              </Grid>
            </div>
          ))}
          <OwnedItemDetails
            selection={ownedItemsSelection}
            onClose={() => setOwnedItemsSelection(null)}
            itemName={selectedItemName}
          />
        </Box>
      )}
    </div>
  );
}
