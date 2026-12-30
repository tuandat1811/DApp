import { SymbolView, type SymbolViewProps } from 'expo-symbols';

type SymbolName = Exclude<SymbolViewProps['name'], string>;

const SYMBOLS = {
  todos: { ios: 'checklist', android: 'checklist', web: 'checklist' },
  fridge: { ios: 'refrigerator', android: 'kitchen', web: 'kitchen' },
  basket: { ios: 'basket', android: 'shopping_basket', web: 'shopping_basket' },
  book: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  discover: { ios: 'sparkles', android: 'explore', web: 'explore' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  heart: { ios: 'heart', android: 'favorite', web: 'favorite' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  barcode: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  utensils: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  up: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
} satisfies Record<string, SymbolName>;

export type IconName = keyof typeof SYMBOLS;
export type IconProps = { name: IconName; size?: number; color: string };

/** The phone's own symbols. The web draws its own, see icon.web.tsx. */
export function Icon({ name, size = 22, color }: IconProps) {
  return <SymbolView name={SYMBOLS[name]} size={size} tintColor={color} />;
}
