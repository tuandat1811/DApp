import { createWidget } from 'expo-widgets';

import { ListWidget } from './list-widget';
import type { ListWidgetProps } from './widget-types';

const blank: ListWidgetProps = { title: '', badge: '', lines: [], more: '', empty: '' };

// Names match the "widgets" list of the expo-widgets plugin in app.json.
export const TodayWidget = createWidget<ListWidgetProps>('TodayWidget', ListWidget, blank);
export const ShoppingWidget = createWidget<ListWidgetProps>('ShoppingWidget', ListWidget, blank);
