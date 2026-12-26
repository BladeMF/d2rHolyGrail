import { useState, ReactChild, MouseEvent } from 'react';
import { styled } from '@mui/material/styles';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import EditIcon from '@mui/icons-material/Edit';
import { Button, Chip, DialogActions, Grid, TextField, Tooltip, Typography } from '@mui/material';
import { GameMode, ItemDetails, Settings, SilospenItem } from '../../@types/main.d';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableRow from '@mui/material/TableRow';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { diablo2ioMapping } from '../../../electron/lib/diablo2ioMapping';
import { Trans, useTranslation } from 'react-i18next';
import DropCalcSettings from '../Settings/DropCalcSettings';
import { PopupTitle } from './styles';
import { grey } from '@mui/material/colors';

const BootstrapDialog = styled(Dialog)(({ theme }) => ({
  '& .MuiDialogContent-root': {
    padding: theme.spacing(2),
  },
  '& .MuiDialogActions-root': {
    padding: theme.spacing(1),
  },
}));

type PopupProps = {
  itemName: string,
  fullItemName: string,
  itemType: string,
  children: ReactChild,
  saveFiles: {[saveName: string]: ItemDetails[]},
  ethSaveFiles: {[saveName: string]: ItemDetails[]},
  appSettings: Settings,
  itemNote: string,
}

export type OwnedItemsSelection = {
  entries: {
    saveFile: string,
    ethereal: boolean,
    items: ItemDetails[],
  }[],
}

type OwnedItemDetailsProps = {
  selection: OwnedItemsSelection | null,
  onClose: () => void,
  itemName: string,
}

/*
 * BEHAVIOR
 * Arguments: accepts selected save-file item copies, a close callback, and the displayed item name.
 * Requirements: none beyond the rendered React/i18n application.
 * Shows the existing detailed stats dialog for every selected item copy and returns no value.
 */
export function OwnedItemDetails({ selection, onClose, itemName }: OwnedItemDetailsProps) {
  const { t } = useTranslation();
  if (!selection) return null;
  const firstItem = selection.entries[0]?.items[0];

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <DialogTitle>
        {itemName}
        <IconButton aria-label="close" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
        {(firstItem?.rarity || firstItem?.baseName) && (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            {firstItem.rarity && (
              <Chip
                size="small"
                label={t(firstItem.rarity)}
                sx={{ color: getRarityColor(firstItem.rarity) }}
              />
            )}
            {firstItem.baseName && firstItem.baseName !== itemName && (
              <Chip size="small" label={t(firstItem.baseName)} sx={{ color: grey[300] }} />
            )}
          </div>
        )}
      </DialogTitle>
      <DialogContent dividers>
        {selection.entries.map(entry => (
          <div key={`${entry.saveFile}-${entry.ethereal}`}>
            <Chip
              size="small"
              label={`${entry.saveFile}${entry.ethereal ? ` - ${t('Ethereal')}` : ''}`}
              sx={{ mt: 1, mb: 1, color: grey[400] }}
            />
            {entry.items.map((item, index) => (
              <div key={`${entry.saveFile}-${entry.ethereal}-${index}`} style={{ marginBottom: 24 }}>
                <Typography variant="h6">
                  {itemName} #{index + 1}
                  {item.ilevel !== null && ` (${t('Item level')} ${item.ilevel})`}
                  {item.ethereal ? ` - ${t('Ethereal')}` : ''}
                </Typography>
                <Table size="small">
                  <TableBody>
                    <ItemStatRow label={t('Quality')} value={item.quality || null} />
                    <ItemStatRow label={t('Personalized')} value={item.personalizedName || null} />
                    <ItemStatRow label={t('Defense')} value={item.defense ?? null} />
                    <ItemStatRow label={t('Damage')} value={formatDamage(item.damage?.min, item.damage?.max)} />
                    <ItemStatRow label={t('Two-hand damage')} value={formatDamage(item.damage?.twoHandMin, item.damage?.twoHandMax)} />
                    <ItemStatRow label={t('Durability')} value={formatDurability(item.currentDurability, item.maxDurability)} />
                    <ItemStatRow label={t('Required strength')} value={item.requiredStrength ?? null} />
                    <ItemStatRow label={t('Required dexterity')} value={item.requiredDexterity ?? null} />
                    <ItemStatRow label={t('Sockets')} value={item.sockets ?? null} />
                    <ItemStatRow label={t('Socketed items')} value={(item.socketedItems || []).join(', ') || null} />
                  </TableBody>
                </Table>
                {!!item.magicAttributes?.length &&
                  <div style={{ marginTop: 12 }}>
                    <Typography variant="subtitle2">{t('Stats')}</Typography>
                    {item.magicAttributes.map((attribute, attributeIndex) =>
                      <Typography key={`${attributeIndex}-${attribute}`} variant="body2">{attribute}</Typography>
                    )}
                  </div>
                }
              </div>
            ))}
          </div>
        ))}
      </DialogContent>
    </Dialog>
  );
}

function getRarityColor(rarity: string): string {
  const colors: {[name: string]: string} = {
    Low: grey[500],
    Normal: grey[400],
    Superior: '#a8b7c5',
    Magic: '#8ea7ff',
    Set: '#75c875',
    Rare: '#f0d36a',
    Unique: '#cda968',
    Crafted: '#e49b55',
  };
  return colors[rarity] || grey[300];
}

function ItemStatRow({ label, value }: { label: string, value: string | number | null }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <TableRow>
      <TableCell component="th" scope="row">{label}</TableCell>
      <TableCell>{value}</TableCell>
    </TableRow>
  );
}

function formatDamage(min?: number | null, max?: number | null): string | null {
  if (min == null || max == null) return null;
  return `${min} - ${max}`;
}

function formatDurability(current?: number | null, max?: number | null): string | null {
  if (current == null || max == null) return null;
  return `${current} / ${max}`;
}

export default function Popup({
  itemType,
  itemName,
  fullItemName,
  saveFiles,
  children,
  appSettings,
  ethSaveFiles,
  itemNote,
}: PopupProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [drop, setDrop] = useState<ReactChild | null>(null);
  const [ownedItemsSelection, setOwnedItemsSelection] = useState<OwnedItemsSelection | null>(null);

  const diablo2ioUrl = diablo2ioMapping[itemName] || 'https://diablo2.io/';

  const handleClickOpen = () => {
    window.Main.on('silospenResponse', (drops: SilospenItem[]) => {
      if (!drops || !drops.sort) {
        setOpen(false);
        return;
      }
      setDrop(
        <TableContainer>
          <Table aria-label="simple table">
            <TableBody>
              {drops
                .sort((dropA, dropB) => (parseInt(dropA.chance.replace(/\s/g, '')) - parseInt(dropB.chance.replace(/\s/g, ''))))
                .map(({name, area, chance}: SilospenItem) => 
                  <TableRow key={name+area+chance} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                    <TableCell component="th" scope="row">{name}</TableCell>
                    <TableCell>{area}</TableCell>
                    <TableCell>1:{chance}</TableCell>
                  </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      );
    });
    window.Main.getSilospen(itemType, itemName);
    setOpen(true);
  };

  const handleClose = () => {
    setDrop(null);
    setOpen(false);
  };

  const handleNotes = () => {
    setNote(itemNote);
    setNoteOpen(true);
  };

  const handleNoteChanged = () => {
    window.Main.setItemNote(itemName, note);
    setNoteOpen(false);
  }

  const handleOwnedItemsContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const saveEntries = [
      ...Object.keys(saveFiles).map(saveFile => ({ saveFile, items: saveFiles[saveFile] })),
      ...Object.keys(ethSaveFiles).map(saveFile => ({ saveFile, items: ethSaveFiles[saveFile] })),
    ];
    if (saveEntries.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    setOwnedItemsSelection({
      entries: saveEntries.map(({ saveFile, items }) => ({
        saveFile,
        ethereal: !!items[0]?.ethereal,
        items,
      })),
    });
  };

  return (
    <>
      <div
        onClick={handleClickOpen}
        onContextMenu={handleOwnedItemsContextMenu}
        style={{ position: 'relative' }}
      >
        {children}
        {open && !drop && <div><HourglassEmptyIcon fontSize="small" style={{ position: 'absolute', top: 15, right: 20 }} /></div>}
      </div>
      <BootstrapDialog
        onClose={handleClose}
        open={open && !!drop}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ m: 0, p: 2 }}>
          <PopupTitle>{fullItemName}</PopupTitle>
          <IconButton
              aria-label="close"
              onClick={handleClose}
              sx={{
                position: 'absolute',
                right: 8,
                top: 8,
                color: (theme) => theme.palette.grey[500],
              }}
            >
            <CloseIcon />
          </IconButton>
          {appSettings.gameMode !== GameMode.Manual && saveFiles && Object.keys(saveFiles).length ?
            <small style={{ fontSize: '11pt', fontWeight: 'normal' }}>
              {Object.keys(saveFiles).map(saveFile => <Chip
                key={saveFile}
                clickable
                onClick={() => setOwnedItemsSelection({ entries: [{ saveFile, ethereal: false, items: saveFiles[saveFile] }] })}
                label={
                  <>{saveFile}&nbsp;<small>(ilvl: {saveFiles[saveFile].map(item=>item.ilevel).join(', ')})</small></>
                }
                style={{ marginRight: 5 }}
              />)}
            </small>
          : null}
          {appSettings.gameMode !== GameMode.Manual && ethSaveFiles && Object.keys(ethSaveFiles).length ?
            <small style={{ fontSize: '11pt', fontWeight: 'normal' }}>
              {Object.keys(ethSaveFiles).map(saveFile => <Chip
                variant='outlined'
                key={saveFile}
                clickable
                onClick={() => setOwnedItemsSelection({ entries: [{ saveFile, ethereal: true, items: ethSaveFiles[saveFile] }] })}
                label={
                  <>{saveFile}&nbsp;<small>(ilvl: {ethSaveFiles[saveFile].map(item=>item.ilevel).join(', ')})</small></>
                }
                style={{ marginRight: 5 }}
              />)}
            </small>
          : null}
          <Tooltip title={<Trans>Edit notes</Trans>}>
            <IconButton
                aria-label="notes"
                onClick={handleNotes}
                sx={{
                  position: 'absolute',
                  right: 8,
                  top: 48,
                  color: (theme) => theme.palette.grey[500],
                }}
            >
              <EditIcon />
            </IconButton>
          </Tooltip>
        </DialogTitle>
        <DialogContent dividers>
          {itemNote && itemNote !== '' && 
            <Typography
              variant="body1"
              style={{
                whiteSpace: 'pre',
                paddingBottom: 15,
                borderBottom: "1px solid #4f4f4f",
                marginBottom: 15
            }}>{itemNote}</Typography>
          }
          <div style={{ marginBottom: 20 }}>
            {t('Item info on Diablo2.io')}
            <Typography variant="subtitle2">
              <a
                href="#"
                onClick={() => { window.Main.openUrl(diablo2ioUrl) }}
                style={{
                  fontSize: '10pt',
                }}
              >
                {diablo2ioUrl}
              </a>
            </Typography>
          </div>
          <Grid container spacing={0}>
            <Grid item xs={6}>
              {t('Silospen.com drop calculator')}
              <Typography variant="subtitle2">
                <a
                  href="#"
                  onClick={() => { window.Main.openUrl('https://dropcalc.silospen.com/') }}
                  style={{
                    fontSize: '10pt',
                  }}
                >
                  https://dropcalc.silospen.com/
                </a>
              </Typography>
            </Grid>
            <Grid item xs={6}>
              <Grid container spacing={0} alignItems="center">
                <Grid item xs>
                  <DropCalcSettings appSettings={appSettings} />
                </Grid>
                <Grid item xs={2}>
                  <Button variant='outlined' fullWidth onClick={() => { window.Main.getSilospen(itemType, itemName); }}>{t("Update")}</Button>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
          <div style={{ margin: 20 }}>
            {drop}
          </div>
        </DialogContent>
      </BootstrapDialog>
      <Dialog open={noteOpen} fullWidth onClose={() => setNoteOpen(false)}>
        <DialogTitle>{fullItemName}</DialogTitle>
        <DialogContent>
          <TextField
            multiline
            autoFocus
            margin="dense"
            id="name"
            rows={10}
            fullWidth
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNoteOpen(false)}><Trans>Cancel</Trans></Button>
          <Button onClick={handleNoteChanged}><Trans>Save</Trans></Button>
        </DialogActions>
      </Dialog>
      <OwnedItemDetails
        itemName={fullItemName}
        selection={ownedItemsSelection}
        onClose={() => setOwnedItemsSelection(null)}
      />
    </>  
  );
}
