import { useEffect } from 'react';

import { useShoppingList } from '@/features/shopping/shopping-repository';
import { useTodosForDay } from '@/features/todos/todo-repository';
import { useCurrentDay } from '@/hooks/use-today';
import { useT } from '@/i18n';
import { formatQuantity } from '@/lib/number';

import { WIDGET_LINES, type WidgetLine } from './widget-types';
import { ShoppingWidget, TodayWidget } from './widgets';

/** The first lines, and "+N more" for the rest. */
function fit(lines: WidgetLine[], more: (n: number) => string) {
  const shown = lines.slice(0, WIDGET_LINES);
  return {
    lines: shown,
    more: lines.length > shown.length ? more(lines.length - shown.length) : '',
  };
}

/**
 * Keeps the home screen widgets in step with the database while the app runs: today's open
 * to-dos and what is left to buy. Widgets cannot read the database themselves, so they show
 * what the app last sent them.
 */
export function WidgetSync() {
  const t = useT();
  const today = useCurrentDay();
  const { data: todos } = useTodosForDay(today, today);
  const { data: shopping } = useShoppingList();

  useEffect(() => {
    const open = todos.filter((todo) => !todo.done);
    const lines = open.map((todo) => ({ text: todo.title, detail: todo.remindTime ?? '' }));
    TodayWidget.updateSnapshot({
      title: t.widgets.todayTitle,
      badge: todos.length ? `${todos.length - open.length}/${todos.length}` : '',
      ...fit(lines, t.widgets.more),
      empty: todos.length ? t.widgets.todayAllDone : t.widgets.todayEmpty,
    });
  }, [todos, t]);

  useEffect(() => {
    const left = shopping.filter((item) => !item.checked);
    const lines = left.map((item) => ({
      text: item.name,
      detail: formatQuantity(item.quantity, item.unit),
    }));
    ShoppingWidget.updateSnapshot({
      title: t.widgets.shoppingTitle,
      badge: left.length ? String(left.length) : '',
      ...fit(lines, t.widgets.more),
      empty: t.widgets.shoppingEmpty,
    });
  }, [shopping, t]);

  return null;
}
