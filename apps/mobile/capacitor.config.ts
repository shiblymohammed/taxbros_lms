import type { CapacitorConfig } from '@capacitor/cli';

/**
 * TAXBROS LMS Android app (Task 64, R33).
 *
 * The app is an internet-connected wrapper around the hosted web app: it loads CAP_SERVER_URL,
 * so web, PWA and Android all use the same backend and records. `www/` only holds the page
 * shown when the server cannot be reached.
 *
 *   CAP_SERVER_URL=https://lms.example.com pnpm --filter mobile sync
 *
 * Development against a local `next dev` from the Android emulator:
 *   CAP_SERVER_URL=http://10.0.2.2:3000 pnpm --filter mobile sync
 */
const serverUrl = process.env.CAP_SERVER_URL || 'https://taxbros.acharyaprofessionalaccountants.in';
const isHttp = serverUrl.startsWith('http://');

const config: CapacitorConfig = {
  // Package ID and name are client choices; change both before the first release build
  appId: process.env.CAP_APP_ID || 'in.taxbros.lms',
  appName: 'TAXBROS LMS',
  webDir: 'www',
  // Brand teal behind the web view, so there is no white flash between the splash and the first page
  backgroundColor: '#0f4c5c',
  server: {
    url: serverUrl,
    // Plain http is allowed only for local development URLs
    cleartext: isHttp,
    androidScheme: 'https',
    errorPath: 'offline.html',
  },
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: isHttp,
    // Lets the web app know it is running inside the Android app (it shows its branded splash then)
    appendUserAgent: 'TaxbrosApp',
  },
  plugins: {
    // The native launch screen (logo on teal) hands over to the web app's branded splash, which hides
    // it as soon as it is drawn; launchShowDuration is only the fallback if that never happens.
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: true,
      launchFadeOutDuration: 250,
      backgroundColor: '#0f4c5c',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f4c5c',
      overlaysWebView: false,
    },
  },
};

export default config;
