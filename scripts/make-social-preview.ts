/**
 * Renders the 1200×630 social preview image (public/og-image.png) from inline HTML/SVG.
 * Run: npx tsx scripts/make-social-preview.ts   (set PW_CHANNEL=msedge or chrome to use an installed browser)
 */
import { chromium } from '@playwright/test';

const boxes = Array.from({ length: 18 }, (_, i) => {
  const col = i % 6;
  const row = Math.floor(i / 6);
  const tones = ['#2cc3b5', '#5fd4c8', '#1f9e93', '#c49a6c', '#d2ad80', '#b88a58'];
  return `<rect x="${238 + col * 62}" y="${218 - row * 50}" width="58" height="46" rx="4" fill="${tones[(i * 5) % tones.length]}" stroke="rgba(0,0,0,.25)"/>`;
}).join('');

const html = `<!doctype html><html><head><style>
  body{margin:0;width:1200px;height:630px;background:radial-gradient(1200px 600px at 80% 20%,#12333a 0%,#0b0f14 60%);font-family:'Segoe UI',Inter,system-ui,sans-serif;color:#e6edf3;overflow:hidden}
  .wrap{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column}
  .tag{color:#2cc3b5;font-weight:600;letter-spacing:.12em;font-size:20px;text-transform:uppercase}
  h1{font-size:84px;margin:14px 0 8px;letter-spacing:-.02em}
  p{font-size:30px;line-height:1.35;color:#a9b4c0;max-width:500px;margin:0}
  .foot{margin-top:auto;font-size:22px;color:#7d8996}
  .foot b{color:#e6edf3}
  svg{position:absolute;right:30px;top:190px}
</style></head><body><div class="wrap">
  <div class="tag">Smart load planning · Cold chain · Green corridor</div>
  <h1>LoadLens 3D</h1>
  <p>Pack trucks in 3D, watch temperatures, clear corridors for organs and track stock, right in the browser.</p>
  <div class="foot">Developed by <b>ARYAN KALE</b> · open source · works offline</div>
</div>
<svg width="660" height="380" viewBox="0 0 660 380">
  <rect x="226" y="80" width="400" height="200" rx="8" fill="rgba(255,255,255,.06)" stroke="#5b6672" stroke-width="3"/>
  ${boxes}
  <rect x="96" y="150" width="122" height="130" rx="16" fill="#F26B1D"/>
  <rect x="112" y="166" width="70" height="52" rx="6" fill="#eef6fc" opacity=".85"/>
  <circle cx="150" cy="200" r="9" fill="#c08a62"/><rect x="141" y="208" width="18" height="12" rx="4" fill="#4f6b8a"/>
  <rect x="86" y="274" width="550" height="16" rx="4" fill="#2a2e35"/>
  ${[150, 300, 350, 540, 590].map((x) => `<circle cx="${x}" cy="298" r="28" fill="#1c1f24" stroke="#3b4048" stroke-width="6"/>`).join('')}
  <path d="M0 340 H660" stroke="#22c55e" stroke-width="6" stroke-dasharray="18 14" opacity=".8"/>
</svg></body></html>`;

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: 'public/og-image.png' });
await browser.close();
console.log('wrote public/og-image.png');
