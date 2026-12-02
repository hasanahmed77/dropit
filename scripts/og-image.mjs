// Renders the Open Graph / Twitter card (1200×630) with the site's own fonts and colours, into
// src/app/opengraph-image.png and twitter-image.png, which Next serves as the share preview.
// Run after changing the brand: `node scripts/og-image.mjs` (needs the internet for Google Fonts).
import { chromium } from "playwright";
import { copyFile } from "node:fs/promises";

const html = /* html */ `<!doctype html>
<html><head>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@800&family=JetBrains+Mono:wght@500;700&display=block" rel="stylesheet">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: #0e0e0d; color: #f3f1ec; font-family: Archivo; position: relative; overflow: hidden; }
  .top { position: absolute; top: 64px; left: 80px; display: flex; align-items: center; gap: 16px; font: 700 34px "JetBrains Mono"; }
  h1 { position: absolute; top: 172px; left: 80px; font-weight: 800; font-size: 112px; line-height: 0.98; letter-spacing: -0.035em; }
  h1 u { text-decoration-color: #ff4f00; text-decoration-thickness: 10px; text-underline-offset: 10px; }
  .url { position: absolute; left: 80px; bottom: 72px; display: flex; font: 500 30px "JetBrains Mono"; border: 2px solid #f3f1ec; }
  .url span { padding: 16px 20px; }
  .url b { background: #ff4f00; color: #121212; font-weight: 500; padding: 16px 6px; }
  .bar { position: absolute; right: 0; top: 0; bottom: 0; width: 18px; background: #ff4f00; }
</style></head>
<body>
  <div class="top">
    <svg width="44" height="44" viewBox="0 0 32 32"><rect x="10" y="3" width="19" height="19" fill="#0e0e0d" stroke="#f3f1ec" stroke-width="2.5"/><rect x="3" y="10" width="19" height="19" fill="#ff4f00" stroke="#f3f1ec" stroke-width="2.5"/></svg>
    ezdeck
  </div>
  <h1>Upload once.<br>Present <u>anywhere.</u></h1>
  <div class="url"><span>ezdeck.vercel.app/zary/</span><b>thesis-defense</b><span style="padding-left:0"></span></div>
  <div class="bar"></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "src/app/opengraph-image.png" });
await browser.close();
await copyFile("src/app/opengraph-image.png", "src/app/twitter-image.png");
console.log("wrote src/app/opengraph-image.png and twitter-image.png");
