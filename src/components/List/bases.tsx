import { BasesInSaves } from '../../@types/main.d';
import { InventoryPanel } from './inventory';

type BasesPanelProps = {
  bases: BasesInSaves,
  hidden: boolean,
  search: string,
  attributeFilter?: string[],
  showAttributes?: boolean,
}

/*
 * BEHAVIOR
 * Arguments: accepts normal bases, visibility, and optional text and attribute filters.
 * Requirements: none beyond the rendered React/i18n application.
 * Shows matching normal equipment bases with their variants and detailed item stats.
 */
export function BasesPanel({
  bases,
  hidden,
  search,
  attributeFilter = [],
  showAttributes = false,
}: BasesPanelProps) {
  return (
    <InventoryPanel
      items={bases}
      hidden={hidden}
      search={search}
      attributeFilter={attributeFilter}
      emptyMessage="No normal bases found"
      panelId="bases-tabpanel"
      showRarity={false}
      showAttributes={showAttributes}
    />
  );
}
