import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * The HTML around every page of the web version. Makes it installable on an iPhone
 * (Safari → Share → Add to Home Screen) and on Android, full screen and usable offline.
 * Only used on the web, when pages are rendered at build time.
 */
export default function Root({ children }: PropsWithChildren) {
  // The app's scripts, fonts and styles: the HTML must include them itself.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="vi" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* viewport-fit=cover: draw under the notch and home bar; safe-area insets keep content clear. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <ScrollViewStyleReset />

        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="DApp" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="theme-color" content="#FBF2E8" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#1A1630" media="(prefers-color-scheme: dark)" />

        <style dangerouslySetInnerHTML={{ __html: pageStyle }} />
        <script dangerouslySetInnerHTML={{ __html: registerServiceWorker }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

/** No rubber-band bounce or grey tap flash: it should feel like an app, not a page. */
const pageStyle = `
html, body { overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
body { background-color: #FBF2E8; }
@media (prefers-color-scheme: dark) { body { background-color: #1A1630; } }
`;

/** Not during development: a cached bundle would hide the changes being made. */
const registerServiceWorker = `
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js'); });
}
`;
