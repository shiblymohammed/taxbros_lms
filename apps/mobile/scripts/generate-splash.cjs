/**
 * Draws the Android launch (splash) images from the TAXBROS logo.
 *
 *   pnpm --filter mobile splash
 *
 * Writes:
 *   res/drawable*\/splash.png      full-screen launch image (older Android): the logo centred on brand teal
 *   res/drawable-*dpi/splash_icon.png  the logo for the Android 12+ splash screen, sized to its 288dp canvas
 *
 * The web app then shows the full branded splash (name, tagline, loading bar) with the logo in the
 * same place, so the hand-over from the native screen is seamless (apps/web: AppSplash).
 */
const path = require('path');
const fs = require('fs');

// sharp comes with @capacitor/assets (a dev dependency of this package)
const assetsDir = path.dirname(require.resolve('@capacitor/assets/package.json'));
const sharp = require(require.resolve('sharp', { paths: [assetsDir] }));

const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const LOGO = path.resolve(ROOT, '..', 'web', 'public', 'logo.webp');

// Brand colours (apps/web globals.css: brand-strong, brand)
const TEAL_TOP = '#0f4c5c';
const TEAL_BOTTOM = '#0b3a47';
const GLOW = '#1f7a8c';

// The logo is about 112dp wide on every screen (the web splash uses the same size)
const LOGO_DP = 112;
const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const background = (w, h) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${TEAL_TOP}"/><stop offset="1" stop-color="${TEAL_BOTTOM}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${GLOW}" stop-opacity="0.55"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * 0.42}" fill="url(#glow)"/>
</svg>`);

async function logoAt(widthPx) {
  return sharp(LOGO).resize({ width: Math.round(widthPx) }).png().toBuffer({ resolveWithObject: true });
}

/** Density of a res folder such as drawable-port-xhdpi; plain "drawable" counts as mdpi. */
function densityOf(folder) {
  const m = folder.match(/(xxxhdpi|xxhdpi|xhdpi|hdpi|mdpi)$/);
  return m ? DENSITY[m[1]] : 1;
}

async function splashImages() {
  const folders = fs.readdirSync(RES).filter((d) => d.startsWith('drawable') && fs.existsSync(path.join(RES, d, 'splash.png')));
  for (const folder of folders) {
    const file = path.join(RES, folder, 'splash.png');
    const { width, height } = await sharp(file).metadata();
    const logo = await logoAt(Math.min(LOGO_DP * densityOf(folder), Math.min(width, height) * 0.4));
    const out = await sharp(background(width, height))
      .composite([
        {
          input: logo.data,
          left: Math.round((width - logo.info.width) / 2),
          top: Math.round((height - logo.info.height) / 2),
        },
      ])
      .png()
      .toBuffer();
    fs.writeFileSync(file, out);
    console.log(`  ${folder}/splash.png  ${width}x${height}`);
  }
}

async function android12Icons() {
  for (const [name, d] of Object.entries(DENSITY)) {
    const canvas = Math.round(288 * d);
    const logo = await logoAt(LOGO_DP * d);
    const dir = path.join(RES, `drawable-${name}`);
    fs.mkdirSync(dir, { recursive: true });
    await sharp({ create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([
        {
          input: logo.data,
          left: Math.round((canvas - logo.info.width) / 2),
          top: Math.round((canvas - logo.info.height) / 2),
        },
      ])
      .png()
      .toFile(path.join(dir, 'splash_icon.png'));
    console.log(`  drawable-${name}/splash_icon.png  ${canvas}x${canvas}`);
  }
}

(async () => {
  console.log('Launch images:');
  await splashImages();
  console.log('Android 12+ splash icon:');
  await android12Icons();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
