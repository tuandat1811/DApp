import type { IconName, IconProps } from './icon';

/** Outlines on a 24 × 24 grid. */
const PATHS: Record<IconName, string> = {
  todos: 'M3.5 6.5l1.5 1.5 3-3M3.5 16.5l1.5 1.5 3-3M12 7h8.5M12 17h8.5',
  fridge: 'M7.5 3h9A1.5 1.5 0 0118 4.5v15a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 016 19.5v-15A1.5 1.5 0 017.5 3zM6 10h12M9 6v1.5M9 13v3',
  basket: 'M3 10h18l-1.8 9a1.5 1.5 0 01-1.5 1.2H6.3A1.5 1.5 0 014.8 19zM7.5 10L11 4M16.5 10L13 4M9 13.5v3.5M12 13.5v3.5M15 13.5v3.5',
  book: 'M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2zM12 6.5v14',
  discover: 'M11 4l1.7 4.8L17.5 10.5l-4.8 1.7L11 17l-1.7-4.8L4.5 10.5l4.8-1.7zM18.5 15v5M16 17.5h5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 100 4 2 2 0 000-4zM9 15a2 2 0 100 4 2 2 0 000-4z',
  search: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.3 15.3L20 20',
  plus: 'M12 5v14M5 12h14',
  heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0112 7a4.3 4.3 0 018 2.3C20 15 12 20 12 20z',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M7 11H5.5v9h13v-9H17',
  barcode: 'M4 8V5.5A1.5 1.5 0 015.5 4H8M16 4h2.500A1.5 1.5 0 0120 5.500V8M20 16v2.500a1.5 1.5 0 01-1.500 1.500H16M8 20H5.500A1.5 1.5 0 014 18.500V16M8 9v6M11 9v6M13.500 9v6M16 9v6',
  back: 'M14.500 5.500L8 12l6.500 6.500',
  edit: 'M4.500 19.500l1-4L16 5a1.800 1.800 0 012.500 0l.5.500a1.800 1.800 0 010 2.500L8.500 18.500zM14 7l3 3',
  utensils: 'M7 3v18M4.500 3v4.500A2.500 2.500 0 007 10a2.500 2.500 0 002.500-2.500V3M17 21v-7M17 14h-2.500V8c0-3 1-5 2.500-5z',
  close: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  up: 'M12 19V5M6 11l6-6 6 6',
};

/** Drawn inline: the symbol font expo-symbols loads on the web is about 1 MB. */
export function Icon({ name, size = 22, color }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ display: 'block', flexShrink: 0 }}>
      <path d={PATHS[name]} />
    </svg>
  );
}
