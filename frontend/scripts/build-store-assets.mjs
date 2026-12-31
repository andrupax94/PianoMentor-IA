// description: Genera los activos de ficha de Play Store que no dependen del dispositivo (M-001.8): icono 512x512 y feature graphic 1024x500 en docs/store a partir de Logo.svg y los colores de marca.
// context: `npm run store:assets`. Las capturas landscape se sacan del móvil real en M-001.7/M-001.8.

import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(frontendDir, "..", "docs", "store");
const logoPath = resolve(frontendDir, "public/assets/icons/Logo.svg");
const NAVY = "#0c1829";
const NAVY_DEEP = "#070e1c";
const GOLD = "#ffa015";

const logo = await readFile(logoPath);
const logoPng = await sharp(logo, { density: 900 }).resize({ width: 330 }).png().toBuffer();
const logoMeta = await sharp(logoPng).metadata();

await mkdir(outDir, { recursive: true });

// Icono 512x512 (Play Console exige 512x512 PNG 32 bits).
const iconLogo = await sharp(logo, { density: 900 }).resize({ width: 380 }).png().toBuffer();
const iconMeta = await sharp(iconLogo).metadata();
await sharp({
  create: { width: 512, height: 512, channels: 4, background: NAVY },
})
  .composite([
    {
      input: iconLogo,
      left: Math.round((512 - 380) / 2),
      top: Math.round((512 - (iconMeta.height ?? 380)) / 2),
    },
  ])
  .png()
  .toFile(resolve(outDir, "icon-512.png"));

// Feature graphic 1024x500 (sin texto en los márgenes: Play puede recortar).
const featureSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${NAVY}"/>
      <stop offset="1" stop-color="${NAVY_DEEP}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.35" r="0.65">
      <stop offset="0" stop-color="${GOLD}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="500" fill="url(#bg)"/>
  <rect width="1024" height="500" fill="url(#glow)"/>
  <text x="470" y="228" fill="#ffffff" font-family="Gabriola, Segoe UI, sans-serif" font-size="92" font-weight="700">PianoMentor AI</text>
  <text x="474" y="286" fill="#c9d3e3" font-family="Segoe UI, Arial, sans-serif" font-size="27">Tu profesor de piano con IA, nota a nota</text>
  <text x="474" y="335" fill="${GOLD}" font-family="Segoe UI, Arial, sans-serif" font-size="21" letter-spacing="1.5">PIANO VIRTUAL · PARTITURA · MENTOR</text>
</svg>`);
await sharp(featureSvg)
  .composite([
    {
      input: logoPng,
      left: 70,
      top: Math.round((500 - (logoMeta.height ?? 230)) / 2),
    },
  ])
  .png()
  .toFile(resolve(outDir, "feature-graphic-1024x500.png"));

console.log("Activos Play Store generados en", outDir);
