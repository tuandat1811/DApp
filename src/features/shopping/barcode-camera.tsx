import { CameraView, useCameraPermissions } from 'expo-camera';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

import { PRODUCT_BARCODES } from './barcode';

type Props = {
  /** While true, codes in view are ignored (a scan is being handled). */
  paused: boolean;
  onCode: (code: string) => void;
};

/** The camera, reading product barcodes. Asks for the camera first if it may. */
export function BarcodeCamera({ paused, onCode }: Props) {
  const theme = useTheme();
  const t = useT();
  const [permission, requestPermission] = useCameraPermissions();

  if (!permission)
    return <View style={[styles.frame, { backgroundColor: theme.backgroundElement }]} />;

  if (!permission.granted) {
    // Once refused for good, only the phone's settings can allow it.
    const askable = permission.canAskAgain;
    return (
      <View style={[styles.frame, styles.center, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t.scan.cameraNeeded}
        </ThemedText>
        <Pressable
          onPress={askable ? requestPermission : () => Linking.openSettings()}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.accent },
            pressed && styles.dimmed,
          ]}
        >
          <ThemedText type="smallBold" themeColor="onAccent">
            {askable ? t.scan.allowCamera : t.scan.openSettings}
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.frame}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: [...PRODUCT_BARCODES] }}
        onBarcodeScanned={paused ? undefined : (result) => onCode(result.data)}
      />
      {/* Where to hold the barcode. */}
      <View
        pointerEvents="none"
        style={[styles.guide, { borderColor: paused ? theme.textSecondary : theme.bulbAlt }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: 240,
    borderRadius: Radius.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  centerText: {
    textAlign: 'center',
  },
  guide: {
    width: '72%',
    height: 110,
    borderWidth: 3,
    borderRadius: Radius.input,
  },
  button: {
    borderRadius: Radius.input,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  dimmed: {
    opacity: 0.5,
  },
});
