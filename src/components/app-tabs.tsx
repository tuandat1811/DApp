import { NativeTabs } from 'expo-router/native-tabs';

import { Fonts } from '@/constants/theme';
import { useShoppingCount } from '@/features/shopping/shopping-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export default function AppTabs() {
  const colors = useTheme();
  const t = useT();
  const { data: toBuy } = useShoppingCount();

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      rippleColor={colors.backgroundSelected}
      tintColor={colors.accent}
      iconColor={{ default: colors.textSecondary, selected: colors.accent }}
      labelStyle={{
        default: { color: colors.textSecondary, fontFamily: Fonts.bodyMedium },
        selected: { color: colors.text, fontFamily: Fonts.bodySemiBold },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.tabs.todos}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="fridge">
        <NativeTabs.Trigger.Label>{t.tabs.fridge}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="refrigerator" md="kitchen" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="shopping">
        <NativeTabs.Trigger.Label>{t.tabs.shopping}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="basket" md="shopping_basket" />
        {toBuy > 0 && <NativeTabs.Trigger.Badge>{String(toBuy)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="recipes">
        <NativeTabs.Trigger.Label>{t.tabs.recipes}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book" md="menu_book" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="discover">
        <NativeTabs.Trigger.Label>{t.tabs.discover}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="explore" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
