import { Platform, Share } from 'react-native';

import { ingredientLabel } from '@/features/ingredients/ingredient-repository';
import { getT } from '@/i18n';
import { unitLabel } from '@/i18n/units';
import { formatQuantity } from '@/lib/number';

import { AISLES, aisleOf } from './aisles';
import type { ShoppingRow } from './shopping-repository';

/**
 * What is left to buy as plain text for a chat app (Zalo, Messenger…), grouped by store section
 * like the list, with a box in front of each item to tick off by hand.
 */
export function shoppingListText(items: ShoppingRow[]): string {
  const t = getT();
  const toBuy = items.filter((i) => !i.checked);
  const groups = AISLES.map((aisle) => ({
    aisle,
    items: toBuy.filter((i) => aisleOf(i.name, ingredientLabel(i.name)) === aisle),
  })).filter((g) => g.items.length > 0);
  const showAisles = groups.length > 1 || groups[0]?.aisle !== 'other';

  const line = (item: ShoppingRow) => {
    const amount =
      formatQuantity(item.quantity, item.unit) || (item.unit ? unitLabel(item.unit) : '');
    return `☐ ${ingredientLabel(item.name)}${amount ? ` (${amount})` : ''}`;
  };
  const sections = groups.map((g) =>
    [...(showAisles ? [t.shopping.aisles[g.aisle]] : []), ...g.items.map(line)].join('\n'),
  );
  return [t.share.heading(toBuy.length), ...sections].join('\n\n');
}

export type ShareResult = 'shared' | 'copied' | 'failed';

/** Opens the phone's share sheet; on a computer's browser without one, copies the text instead. */
export async function shareText(text: string): Promise<ShareResult> {
  if (Platform.OS === 'web') {
    const nav = globalThis.navigator as Navigator | undefined;
    try {
      if (nav?.share) {
        await nav.share({ text });
        return 'shared';
      }
      await nav?.clipboard.writeText(text);
      return 'copied';
    } catch (error) {
      // Closing the share sheet is not a failure.
      return (error as Error)?.name === 'AbortError' ? 'shared' : 'failed';
    }
  }
  try {
    await Share.share({ message: text });
    return 'shared';
  } catch {
    return 'failed';
  }
}
