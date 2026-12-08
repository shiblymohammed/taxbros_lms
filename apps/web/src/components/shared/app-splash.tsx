import { AppSplashController } from './app-splash-controller';

/**
 * Runs before the first paint: shows the splash when the site is opened as an app (the Android
 * app, or the installed PWA), once per launch. `?splash=1` shows it in a normal browser, to preview.
 */
const decide = `(function(){try{
var w=window,n=w.navigator,q=w.location.search.indexOf('splash=1')>-1;
var app=/TaxbrosApp/.test(n.userAgent)||!!(w.Capacitor&&w.Capacitor.isNativePlatform&&w.Capacitor.isNativePlatform())
||w.matchMedia('(display-mode: standalone)').matches||n.standalone===true;
if(q||(app&&!w.sessionStorage.getItem('tb-splash'))){document.documentElement.classList.add('tb-splash');}
}catch(e){}})();`;

/**
 * Branded splash screen for the mobile app: the TAXBROS mark in the same place as on the native
 * launch screen (apps/mobile), then the name, a fine rule, the tagline and a loading bar.
 * Hidden unless the script above switches it on; styles are in globals.css (#app-splash).
 */
export function AppSplash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: decide }} />
      <div id="app-splash" role="status" aria-label="Loading TAXBROS">
        <div className="app-splash__frame" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element -- must show before the app has loaded */}
        <img
          className="app-splash__mark"
          src="/logo.webp"
          alt=""
          width={112}
          height={100}
          decoding="sync"
        />
        <div className="app-splash__brand" aria-hidden="true">
          <p className="app-splash__name">TAXBROS</p>
          <div className="app-splash__rule">
            <span />
            <i />
            <span />
          </div>
          <p className="app-splash__tagline">Learn · Practice · Master taxation</p>
        </div>
        <div className="app-splash__foot" aria-hidden="true">
          <div className="app-splash__bar">
            <span />
          </div>
          <p>by Acharya Professional Accountants</p>
        </div>
      </div>
      <AppSplashController />
    </>
  );
}
