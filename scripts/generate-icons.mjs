// Generates PWA / iOS icons from an inline SVG using sharp (bundled with Next.js).
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

const mark = (bg, fg, pad = 0) => {
  const s = 512;
  const inner = s - pad * 2;
  const k = inner / 64;
  const tx = (v) => pad + v * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" ${pad ? "" : `rx="${16 * k}"`} fill="${bg}"/>
  <g fill="none" stroke="${fg}" stroke-width="${5.5 * k}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M${tx(18)} ${tx(42)} L${tx(30)} ${tx(30)} L${tx(37)} ${tx(37)} L${tx(47)} ${tx(24)}"/>
    <path d="M${tx(38)} ${tx(22)} H${tx(48)} V${tx(32)}"/>
  </g></svg>`;
};

mkdirSync("public/icons", { recursive: true });
const BG = "#1f2125";
const FG = "#f5f5f5";
writeFileSync("public/icons/icon.svg", mark(BG, FG));
const full = Buffer.from(mark(BG, FG));
// Maskable: full-bleed background, artwork inside the 80% safe zone.
const maskable = Buffer.from(mark(BG, FG, 72));
const jobs = [
  [full, 192, "icon-192.png"],
  [full, 512, "icon-512.png"],
  [maskable, 192, "maskable-192.png"],
  [maskable, 512, "maskable-512.png"],
  [maskable, 180, "apple-touch-icon.png"],
  [full, 32, "favicon-32.png"],
];
for (const [svg, size, name] of jobs) await sharp(svg).resize(size, size).png().toFile(`public/icons/${name}`);
console.log("icons generated");
