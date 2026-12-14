import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { DISCOVER_HOME } from '@/features/discover/routes';
import { SHOPPING_HOME } from '@/features/shopping/routes';
import { RECIPES_HOME } from '@/features/recipes/routes';
import { useT } from '@/i18n';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export default function AppTabs() {
  const t = useT();
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>{t.tabs.todos}</TabButton>
          </TabTrigger>
          <TabTrigger name="fridge" href="/fridge" asChild>
            <TabButton>{t.tabs.fridge}</TabButton>
          </TabTrigger>
          <TabTrigger name="shopping" href={SHOPPING_HOME} asChild>
            <TabButton>{t.tabs.shopping}</TabButton>
          </TabTrigger>
          <TabTrigger name="recipes" href={RECIPES_HOME} asChild>
            <TabButton>{t.tabs.recipes}</TabButton>
          </TabTrigger>
          <TabTrigger name="discover" href={DISCOVER_HOME} asChild>
            <TabButton>{t.tabs.discover}</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

// `ref` is dropped: its type from TabTrigger does not match Pressable's, and nothing needs it.
export function TabButton({ children, isFocused, ref: _ref, ...props }: TabTriggerSlotProps) {
  const width = useWindowDimensions().width;
  const narrow = width < 600;
  // Small phones: tighter buttons so all five fit.
  const tight = width < 380;
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [narrow && styles.tabSlotNarrow, pressed && styles.pressed]}>
      <ThemedView
        type={isFocused ? 'accent' : 'backgroundElement'}
        style={[styles.tabButtonView, narrow && styles.tabButtonNarrow, tight && styles.tabButtonTight]}>
        <ThemedText
          numberOfLines={1}
          type={isFocused ? 'smallBold' : 'small'}
          themeColor={isFocused ? 'onAccent' : 'textSecondary'}
          style={tight && styles.tabLabelTight}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  // Phones: no brand, tabs spread evenly. Wider screens: brand on the left.
  const wide = useWindowDimensions().width >= 600;
  // Installed on an iPhone, the page reaches under the home bar: keep the tabs above it.
  const bottom = useSafeAreaInsets().bottom;
  return (
    <View
      {...props}
      style={[
        styles.tabListContainer,
        !wide && styles.tabListNarrow,
        bottom > 0 && { paddingBottom: (wide ? Spacing.three : Spacing.two) + bottom },
      ]}>
      <ThemedView
        type="backgroundElement"
        style={[styles.innerContainer, !wide && styles.innerNarrow]}>
        {wide && (
          <ThemedText type="display" style={styles.brandText}>
            DApp
          </ThemedText>
        )}
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
  },
  tabListNarrow: {
    padding: Spacing.two,
  },
  innerNarrow: {
    paddingHorizontal: Spacing.two,
    justifyContent: 'space-between',
    flexWrap: 'nowrap',
    gap: 0,
  },
  brandText: {
    marginRight: 'auto',
    fontSize: 26,
    lineHeight: 30,
  },
  pressed: {
    opacity: 0.7,
  },
  tabSlotNarrow: {
    flexShrink: 1,
    minWidth: 0,
  },
  tabButtonNarrow: {
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
  },
  tabButtonTight: {
    paddingHorizontal: Spacing.one,
    minWidth: 0,
  },
  tabLabelTight: {
    fontSize: 12,
    lineHeight: 18,
  },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
});
