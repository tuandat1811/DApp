import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { DISCOVER_HOME } from '@/features/discover/routes';
import { RECIPES_HOME } from '@/features/recipes/routes';
import { SHOPPING_HOME } from '@/features/shopping/routes';
import { useShoppingCount } from '@/features/shopping/shopping-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

export default function AppTabs() {
  const t = useT();
  const { data: toBuy } = useShoppingCount();
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <FloatingTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="todos" label={t.tabs.todos} />
          </TabTrigger>
          <TabTrigger name="fridge" href="/fridge" asChild>
            <TabButton icon="fridge" label={t.tabs.fridge} />
          </TabTrigger>
          <TabTrigger name="shopping" href={SHOPPING_HOME} asChild>
            <TabButton icon="basket" label={t.tabs.shopping} badge={toBuy} />
          </TabTrigger>
          <TabTrigger name="recipes" href={RECIPES_HOME} asChild>
            <TabButton icon="book" label={t.tabs.recipes} />
          </TabTrigger>
          <TabTrigger name="discover" href={DISCOVER_HOME} asChild>
            <TabButton icon="discover" label={t.tabs.discover} />
          </TabTrigger>
        </FloatingTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & { icon: IconName; label: string; badge?: number };

// `ref` is dropped: its type from TabTrigger does not match Pressable's, and nothing needs it.
function TabButton({ icon, label, badge = 0, isFocused, ref: _ref, ...props }: TabButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityLabel={badge > 0 ? `${label}, ${badge}` : label}
      style={({ pressed }) => [
        styles.tab,
        isFocused && { backgroundColor: theme.backgroundSelected },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={24} color={isFocused ? theme.text : theme.textSecondary} />
      {badge > 0 && (
        <View style={[styles.badge, { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" themeColor="onAccent" style={styles.badgeText}>
            {badge > 99 ? '99+' : badge}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

/** A pill floating over the page; lists scroll underneath it. */
function FloatingTabList(props: TabListProps) {
  const theme = useTheme();
  // Installed on an iPhone, the page reaches under the home bar: keep the tabs above it.
  const bottom = useSafeAreaInsets().bottom;
  return (
    <View
      {...props}
      style={[styles.container, { paddingBottom: Math.max(bottom, Spacing.three) }]}
      pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: theme.background, borderColor: theme.border }]}>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  bar: {
    flexGrow: 1,
    maxWidth: 420,
    flexDirection: 'row',
    padding: Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1,
    boxShadow: '0 6px 24px rgba(0, 0, 0, 0.12)',
  },
  tab: {
    flex: 1,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 3,
    left: '56%',
    minWidth: 18,
    height: 18,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
  },
  pressed: {
    opacity: 0.6,
  },
});
