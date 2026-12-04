/** One line in a widget: the main text and an optional detail on the right (time, quantity). */
export type WidgetLine = { text: string; detail: string };

/** What a list widget shows. Texts come translated from the app: widget code cannot import. */
export type ListWidgetProps = {
  title: string;
  /** "2/5" for to-dos, the number left to buy for shopping. */
  badge: string;
  lines: WidgetLine[];
  /** "+3 more", or empty when every line fits. */
  more: string;
  /** Shown when there are no lines. */
  empty: string;
};

/** Lines a widget shows before "+N more". Fits a 4×2 widget on most phones. */
export const WIDGET_LINES = 5;
