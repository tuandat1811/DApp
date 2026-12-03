import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TopBar } from '@/components/top-bar';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { importedToRecipeInput } from '@/features/discover/import-from-link';
import { parseRecipePage, type ImportedRecipe } from '@/features/discover/recipe-page';
import { DISCOVER_HOME } from '@/features/discover/routes';
import { findImportedRecipe, saveRecipe } from '@/features/recipes/recipe-repository';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/**
 * Run in the page after every load: hands the page's schema.org JSON-LD back to the app.
 * It only reads; the page is otherwise left alone.
 */
const READ_RECIPE_DATA = `(function () {
  var blocks = Array.prototype.map.call(
    document.querySelectorAll('script[type="application/ld+json"]'),
    function (s) { return s.textContent || ''; }
  );
  window.ReactNativeWebView.postMessage(JSON.stringify({ url: location.href, blocks: blocks }));
})();
true;`;

/**
 * The props used here. react-native-webview 14 types its props as the intersection of the
 * iOS, Android and Windows props, which this project's TypeScript reduces to `never`.
 */
type BrowserProps = {
  source: { uri: string };
  injectedJavaScript: string;
  onLoadStart: () => void;
  onMessage: (event: WebViewMessageEvent) => void;
  sharedCookiesEnabled: boolean;
  style: ViewStyle;
};
const Browser = WebView as unknown as ComponentType<BrowserProps>;

type Status =
  | { kind: 'loading' }
  | { kind: 'none' }
  /** `pageUrl`: where the page ended up after redirects; saved as the recipe's link. */
  | { kind: 'found'; recipe: ImportedRecipe; pageUrl: string };

/**
 * Import from a site that turns away the app's plain download (e.g. behind Cloudflare):
 * the page opens in a browser view like any website, the person passes any check it shows,
 * and the recipe data is read from the page they see.
 */
export default function ImportFromPageScreen() {
  const theme = useTheme();
  const t = useT();
  const { url } = useLocalSearchParams<{ url: string }>();
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [saving, setSaving] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace(DISCOVER_HOME));

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const { url: pageUrl, blocks } = JSON.parse(event.nativeEvent.data) as { url?: string; blocks: string[] };
      const html = blocks.map((b) => `<script type="application/ld+json">${b}</script>`).join('');
      const recipe = parseRecipePage(html);
      setStatus(recipe ? { kind: 'found', recipe, pageUrl: pageUrl || url } : { kind: 'none' });
    } catch {
      setStatus({ kind: 'none' });
    }
  };

  const save = async () => {
    if (status.kind !== 'found' || saving) return;
    setSaving(true);
    try {
      // Either link may already be in the book; open that recipe instead of saving it twice.
      const id =
        (await findImportedRecipe([status.pageUrl, url])) ??
        (await saveRecipe(null, importedToRecipeInput(status.recipe, status.pageUrl)));
      close();
      router.push({ pathname: '/recipes/[id]', params: { id: String(id) } }, { withAnchor: true });
    } finally {
      setSaving(false);
    }
  };

  let host = url;
  try {
    host = new URL(url).host;
  } catch {
    // keep the raw text
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        <TopBar leftLabel={t.common.cancel} onLeft={close} title={host} />

        <View style={[styles.browser, { borderColor: theme.border }]}>
          <Browser
            source={{ uri: url }}
            // Runs after every page load, so it reads again once a check page gives way.
            injectedJavaScript={READ_RECIPE_DATA}
            onLoadStart={() => setStatus({ kind: 'loading' })}
            onMessage={onMessage}
            sharedCookiesEnabled
            style={styles.flex}
          />
        </View>

        <View style={[styles.panel, { backgroundColor: theme.backgroundElement }]}>
          {status.kind === 'loading' ? (
            <View style={styles.panelRow}>
              <ActivityIndicator />
              <ThemedText type="small" themeColor="textSecondary">
                {t.discover.browser.loading}
              </ThemedText>
            </View>
          ) : status.kind === 'none' ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t.discover.browser.noRecipe}
            </ThemedText>
          ) : (
            <>
              <View>
                <ThemedText type="smallBold" numberOfLines={2}>
                  {status.recipe.title}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.discover.browser.summary(status.recipe.ingredients.length, status.recipe.steps.length)}
                </ThemedText>
              </View>
              <Pressable
                onPress={save}
                disabled={saving}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.accent },
                  (pressed || saving) && styles.dimmed,
                ]}>
                <ThemedText type="smallBold" themeColor="onAccent">
                  {saving ? t.common.saving : t.discover.meal.save}
                </ThemedText>
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  browser: {
    flex: 1,
    borderRadius: Radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  panel: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    marginVertical: Spacing.three,
    gap: Spacing.three,
  },
  panelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  dimmed: {
    opacity: 0.6,
  },
});
