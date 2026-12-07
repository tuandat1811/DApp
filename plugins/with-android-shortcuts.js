// Long-press shortcuts on the Android launcher icon ("Add to-do", "Scan barcode", "Shopping").
// Each one opens a dapp:// deep link, which Expo Router turns into a screen, so the app needs
// no code for them. Static shortcuts live in res/xml/shortcuts.xml, named from the main activity.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SHORTCUTS = [
  {
    id: 'add_todo',
    url: 'dapp:///?new=1',
    label: { en: 'Add to-do', vi: 'Thêm việc' },
    // A plus sign.
    glyph: 'M22,15h4v7h7v4h-7v7h-4v-7h-7v-4h7z',
  },
  {
    id: 'scan_barcode',
    url: 'dapp://shopping/scan',
    label: { en: 'Scan barcode', vi: 'Quét mã vạch' },
    // Bars of a barcode.
    glyph:
      'M14,16h2v16h-2zM17,16h1v16h-1zM19,16h3v16h-3zM23,16h1v16h-1zM25,16h2v16h-2zM28,16h1v16h-1zM30,16h4v16h-4z',
  },
  {
    id: 'shopping',
    url: 'dapp://shopping',
    label: { en: 'Shopping list', vi: 'Đi chợ' },
    // A basket: handle over a trapezoid.
    glyph: 'M19,14h10l4,6h-2.4l-3,-4.2h-7.2l-3,4.2h-2.4zM13,21h22l-3,12h-16z',
  },
];

const ACCENT = '#B5502F';

const icon = (glyph) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">
  <path android:fillColor="${ACCENT}" android:pathData="M24,0a24,24 0,1 1,0 48a24,24 0,1 1,0 -48z"/>
  <path android:fillColor="#FFFAF4" android:pathData="${glyph}"/>
</vector>
`;

const strings = (lang) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
${SHORTCUTS.map((s) => `  <string name="shortcut_${s.id}">${s.label[lang]}</string>`).join('\n')}
</resources>
`;

const shortcutsXml = (pkg, activity) => `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${SHORTCUTS.map(
  (s) => `  <shortcut
      android:shortcutId="${s.id}"
      android:enabled="true"
      android:icon="@drawable/shortcut_${s.id}"
      android:shortcutShortLabel="@string/shortcut_${s.id}">
    <intent
        android:action="android.intent.action.VIEW"
        android:data="${s.url}"
        android:targetPackage="${pkg}"
        android:targetClass="${activity}" />
  </shortcut>`,
).join('\n')}
</shortcuts>
`;

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

module.exports = function withAndroidShortcuts(config) {
  config = withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity['meta-data'] = (activity['meta-data'] ?? []).filter(
      (m) => m.$['android:name'] !== 'android.app.shortcuts',
    );
    activity['meta-data'].push({
      $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' },
    });
    return cfg;
  });

  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const pkg = cfg.android?.package;
      if (!pkg) throw new Error('with-android-shortcuts: set android.package in app.json');
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      write(path.join(res, 'xml/shortcuts.xml'), shortcutsXml(pkg, `${pkg}.MainActivity`));
      write(path.join(res, 'values/shortcut_strings.xml'), strings('en'));
      write(path.join(res, 'values-vi/shortcut_strings.xml'), strings('vi'));
      for (const s of SHORTCUTS)
        write(path.join(res, `drawable/shortcut_${s.id}.xml`), icon(s.glyph));
      return cfg;
    },
  ]);
};
