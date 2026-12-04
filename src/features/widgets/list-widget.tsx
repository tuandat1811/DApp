import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import type { WidgetEnvironment } from 'expo-widgets';

import type { ListWidgetProps } from './widget-types';

/**
 * The home screen widget layout, shared by "Today" and "Shopping".
 *
 * The 'widget' directive turns this function into a string that runs on its own in the widget
 * process: it cannot use hooks, imports or anything outside itself. The components and modifiers
 * above are provided there as globals; the imports are only for types. Colors repeat the app's
 * theme (src/constants/theme.ts) for the same reason.
 */
export function ListWidget(props: ListWidgetProps, environment: WidgetEnvironment) {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const c = dark
    ? { bg: '#241F3E', text: '#F3ECFF', muted: '#B3A9CF', accent: '#FFB48A', onAccent: '#1A1630' }
    : { bg: '#FFFAF4', text: '#2E2541', muted: '#76697F', accent: '#B5502F', onAccent: '#FFFAF4' };

  return (
    <Column modifiers={[fillMaxSize(), cornerRadius(20), background(c.bg), paddingAll(14)]}>
      <Row modifiers={[fillMaxWidth()]} verticalAlignment="center">
        <Text color={c.text} maxLines={1} style={{ fontSize: 16, fontWeight: 'bold' }}>
          {props.title}
        </Text>
        <Spacer modifiers={[width(8)]} />
        {props.badge ? (
          <Text
            color={c.onAccent}
            maxLines={1}
            style={{ fontSize: 12, fontWeight: 'bold' }}
            modifiers={[cornerRadius(10), background(c.accent), paddingAll(4)]}
          >
            {` ${props.badge} `}
          </Text>
        ) : null}
      </Row>
      <Spacer modifiers={[height(8)]} />
      {props.lines.length === 0 ? (
        <Text color={c.muted} style={{ fontSize: 14 }}>
          {props.empty}
        </Text>
      ) : null}
      {props.lines.map((line, i) => (
        <Row key={i} modifiers={[fillMaxWidth(), paddingAll(2)]} verticalAlignment="center">
          <Text color={c.accent} style={{ fontSize: 14 }}>
            {'•  '}
          </Text>
          <Text color={c.text} maxLines={1} style={{ fontSize: 14 }}>
            {line.text}
          </Text>
          {line.detail ? (
            <Text color={c.muted} maxLines={1} style={{ fontSize: 13 }}>
              {`  ${line.detail}`}
            </Text>
          ) : null}
        </Row>
      ))}
      {props.more ? (
        <Text color={c.muted} style={{ fontSize: 13 }} modifiers={[paddingAll(2)]}>
          {props.more}
        </Text>
      ) : null}
    </Column>
  );
}
