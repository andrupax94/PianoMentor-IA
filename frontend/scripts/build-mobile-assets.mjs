// description: Genera los PNG fuente de icono y splash Android a partir del Logo.svg del proyecto.
// context: M-001.1; salida en frontend/assets para `npx capacitor-assets generate --android`.

import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const logoPath = resolve(root, "public/assets/icons/Logo.svg");
const outDir = resolve(root, "assets");
const NAVY = "#0c1829";

const svg = await readFile(logoPath);

async function renderLogo(width) {
  return sharp(svg, { density: 600 }).resize({ width }).png().toBuffer();
}

async function compose({ size, logoWidth, background }) {
  const logo = await renderLogo(logoWidth);
  const meta = await sharp(logo).metadata();
  const left = Math.round((size - logoWidth) / 2);
  const top = Math.round((size - meta.height) / 2);
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: logo, left, top }])
    .png()
    .toBuffer();
}

await mkdir(outDir, { recursive: true });

await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: NAVY },
})
  .png()
  .toFile(resolve(outDir, "icon-background.png"));

await sharp(await compose({ size: 1024, logoWidth: 640, background: NAVY }))
  .png()
  .toFile(resolve(outDir, "icon-only.png"));

await sharp(
  await compose({ size: 1024, logoWidth: 540, background: null }),
)
  .png()
  .toFile(resolve(outDir, "icon-foreground.png"));

const splash = await compose({ size: 2732, logoWidth: 900, background: NAVY });
await sharp(splash).png().toFile(resolve(outDir, "splash.png"));
await sharp(splash).png().toFile(resolve(outDir, "splash-dark.png"));

console.log("Assets móviles generados en", outDir);
