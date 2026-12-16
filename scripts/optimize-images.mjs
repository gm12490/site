import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const REPO = process.cwd();
const rewrites = new Map();
let savedBytes = 0;
let converted = 0;

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

async function optimizeFile(fullPath, maxWidth, quality, force) {
  const ext = path.extname(fullPath).toLowerCase();
  if (!['.png', '.jpg', '.jpeg'].includes(ext) || !fs.existsSync(fullPath)) return;
  const stat = fs.statSync(fullPath);
  if (!force && stat.size < 100 * 1024) return;
  const outPath = fullPath.slice(0, -ext.length) + '.webp';
  try {
    const img = sharp(fullPath, { failOn: 'none' }).rotate();
    const meta = await img.metadata();
    const resized =
      meta.width && meta.width > maxWidth
        ? img.resize({ width: maxWidth, withoutEnlargement: true })
        : img;
    const buf = await resized.webp({ quality, effort: 5 }).toBuffer();
    if (buf.length < stat.size || force) {
      fs.writeFileSync(outPath, buf);
      if (outPath !== fullPath) fs.unlinkSync(fullPath);
      const oldRel = '/site/' + path.relative(path.join(REPO, 'public'), fullPath).replace(/\\/g, '/');
      const newRel = '/site/' + path.relative(path.join(REPO, 'public'), outPath).replace(/\\/g, '/');
      rewrites.set(oldRel, newRel);
      savedBytes += stat.size - buf.length;
      converted++;
    }
  } catch (err) {
    console.warn('Skip optimize', fullPath, err.message);
  }
}

await optimizeFile(path.join(REPO, 'public', 'brand', 'banner.png'), 1600, 80, true);
await optimizeFile(path.join(REPO, 'public', 'brand', 'Banner_CNR3.png'), 1200, 85, true);
for (const f of walk(path.join(REPO, 'public', 'people'))) {
  await optimizeFile(f, 360, 82, true);
}
for (const f of walk(path.join(REPO, 'public', 'images'))) {
  await optimizeFile(f, 1400, 82, false);
}

const targets = [
  ...walk(path.join(REPO, 'src', 'content')),
  ...walk(path.join(REPO, 'src', 'data')),
];
for (const t of targets) {
  let txt = fs.readFileSync(t, 'utf8');
  let changed = false;
  for (const [oldRel, newRel] of rewrites.entries()) {
    const oldNoBase = oldRel.replace(/^\/site/, '');
    const newNoBase = newRel.replace(/^\/site/, '');
    if (txt.includes(oldRel)) {
      txt = txt.split(oldRel).join(newRel);
      changed = true;
    } else if (t.endsWith('site.ts') && txt.includes(oldNoBase)) {
      txt = txt.split(oldNoBase).join(newNoBase);
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(t, txt, 'utf8');
}

const srcBanner = path.join(REPO, 'src', 'assets', 'banner.png');
if (fs.existsSync(srcBanner)) fs.unlinkSync(srcBanner);

console.log(`Converted ${converted} images to WebP, saved ${(savedBytes / 1024 / 1024).toFixed(2)} MB`);
