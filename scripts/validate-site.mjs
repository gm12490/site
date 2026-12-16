import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

const DIST = path.resolve('dist');
const SITE_ENV = process.env.SITE_ENV || 'staging';
const IS_PROD = SITE_ENV === 'production';
const BASE = '/site';

const INTENTIONALLY_REMOVED = new Set([
  '/site/seo',
  '/site/elixir_resources',
]);

const HIDDEN_URLS = [
  '/site/events',
  '/site/trainers',
  '/site/collaborators',
  '/site/news',
  '/site/contributors',
];

const errors = [];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

if (!fs.existsSync(DIST)) {
  console.error('dist/ does not exist. Run npm run build first.');
  process.exit(1);
}

// 1. Check .nojekyll
if (!fs.existsSync(path.join(DIST, '.nojekyll'))) {
  errors.push('Missing dist/.nojekyll (required for GitHub Pages _astro/ assets).');
}

// 2. Check robots.txt matches SITE_ENV
const robotsPath = path.join(DIST, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
  errors.push('Missing dist/robots.txt');
} else {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  if (IS_PROD && !robots.includes('Allow: /')) {
    errors.push('Production robots.txt must contain "Allow: /".');
  }
  if (!IS_PROD && !robots.includes('Disallow: /')) {
    errors.push('Staging robots.txt must contain "Disallow: /".');
  }
}

// 3. Check scripts/ not published & _data/events.yml preserved for elixir-italy.org
if (fs.existsSync(path.join(DIST, 'scripts'))) {
  errors.push('dist/scripts/ must not be published!');
}

const eventsYmlPath = path.resolve('_data/events.yml');
if (!fs.existsSync(eventsYmlPath)) {
  errors.push('Missing _data/events.yml (required by the main elixir-italy.org aggregator!).');
} else {
  try {
    const parsedEv = parseYaml(fs.readFileSync(eventsYmlPath, 'utf8'));
    if (parsedEv !== null && !Array.isArray(parsedEv)) {
      errors.push('_data/events.yml must be a YAML list (or empty).');
    } else if (Array.isArray(parsedEv)) {
      const seenIds = new Set();
      parsedEv.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') {
          errors.push(`_data/events.yml entry #${idx + 1} is not an object.`);
          return;
        }
        if (entry.eventID === undefined || entry.eventID === null || String(entry.eventID).trim() === '') {
          errors.push(`_data/events.yml entry #${idx + 1} is missing eventID.`);
        } else {
          const id = String(entry.eventID).trim();
          if (seenIds.has(id)) errors.push(`Duplicate eventID ${id} in _data/events.yml`);
          seenIds.add(id);
        }
        if (!entry.name || !String(entry.name).trim()) {
          errors.push(`_data/events.yml entry #${idx + 1} is missing name.`);
        }
        if (!entry.startDate) {
          errors.push(`_data/events.yml entry #${idx + 1} is missing startDate.`);
        }
      });
    }
  } catch (e) {
    errors.push(`Invalid YAML syntax in _data/events.yml: ${e.message}`);
  }
}

// 4. Check URL parity against scripts/url_inventory.csv
const invPath = path.resolve('scripts/url_inventory.csv');
if (fs.existsSync(invPath)) {
  const lines = fs.readFileSync(invPath, 'utf8').trim().split(/\r?\n/).slice(1);
  const seen = new Set();
  for (const line of lines) {
    const url = line.split(',')[0].trim();
    if (!url || seen.has(url) || INTENTIONALLY_REMOVED.has(url)) continue;
    seen.add(url);
    const rel = url.slice(BASE.length);
    if (rel === '/' || rel === '') {
      if (!fs.existsSync(path.join(DIST, 'index.html'))) errors.push(`Missing URL ${url}`);
    } else {
      const clean = rel.replace(/^\//, '');
      const asFile = path.join(DIST, clean + '.html');
      const asDir = path.join(DIST, clean, 'index.html');
      const asRaw = path.join(DIST, clean);
      if (!fs.existsSync(asFile) && !fs.existsSync(asDir) && !fs.existsSync(asRaw)) {
        errors.push(`Missing historical URL: ${url}`);
      }
    }
  }
}

// 5. Inspect all HTML files in dist/
const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));
let jsonLdCount = 0;

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  // Check staging noindex
  if (!IS_PROD && !html.includes('noindex')) {
    errors.push(`Missing noindex meta on staging page: ${rel}`);
  }

  // Check forbidden leftovers
  for (const bad of ['Maria Verdi', 'example@email.it', 'ELIXIR-Belgium/elixir-toolkit-theme', 'fwo.be', 'bedroesb']) {
    if (html.includes(bad)) {
      errors.push(`Forbidden leftover "${bad}" in ${rel}`);
    }
  }

  // Check raw Liquid leaks
  if (/\{%-?\s*(?:include|if|for|assign)\b/.test(html)) {
    errors.push(`Raw Liquid tag leaked in ${rel}`);
  }

  // Check unparsed Markdown links inside rendered HTML (ignoring script/style/pre/code)
  const stripped = html.replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  if (/\[[^\]]+\]\(https?:\/\/[^)]+\)/.test(stripped)) {
    errors.push(`Unparsed Markdown link leaked in ${rel}`);
  }

  // Check JSON-LD blocks
  const ldMatches = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches) {
    jsonLdCount++;
    if (!IS_PROD) {
      errors.push(`JSON-LD must NOT be emitted in staging mode (${rel})`);
    }
    try {
      const parsed = JSON.parse(m[1]);
      if (parsed['@type'] === 'Course') {
        if (!parsed.provider) errors.push(`Course JSON-LD missing provider in ${rel}`);
        if (!parsed.hasCourseInstance?.startDate) errors.push(`Course JSON-LD missing startDate in ${rel}`);
      }
    } catch (e) {
      errors.push(`Invalid JSON-LD in ${rel}: ${e.message}`);
    }
  }

  // Check internal src/href under /site/
  const attrMatches = [...html.matchAll(/\b(?:href|src)="(\/site\/[^"#?]*)"/g)];
  for (const m of attrMatches) {
    const target = decodeURIComponent(m[1]).slice(BASE.length).replace(/^\//, '');
    if (!target || target.startsWith('pagefind/')) continue;
    const candidates = [
      path.join(DIST, target),
      path.join(DIST, target + '.html'),
      path.join(DIST, target, 'index.html'),
    ];
    if (!candidates.some((c) => fs.existsSync(c))) {
      errors.push(`Broken internal link/asset in ${rel} -> ${m[1]}`);
    }
  }

  // Verify internal/hidden pages are not advertised in header/footer/index/about
  if (['index.html', 'about.html', 'people.html', 'training_courses.html', 'meetings_workshops.html'].includes(rel)) {
    for (const hidden of ['/site/events', '/site/trainers']) {
      if (html.includes(`href="${hidden}"`)) {
        errors.push(`Hidden/internal page ${hidden} is linked in public page ${rel}`);
      }
    }
  }
}

// 6. Check sitemap excludes hidden URLs
const sitemapFiles = walk(DIST).filter((f) => path.basename(f).startsWith('sitemap') && f.endsWith('.xml'));
for (const sm of sitemapFiles) {
  const xml = fs.readFileSync(sm, 'utf8');
  for (const hidden of HIDDEN_URLS) {
    if (xml.includes(`${hidden}<`) || xml.includes(`${hidden}.html<`) || xml.includes(`${hidden}/<`)) {
      errors.push(`Hidden URL ${hidden} appeared in ${path.basename(sm)}`);
    }
  }
}

console.log(`Validated ${htmlFiles.length} HTML files (SITE_ENV=${SITE_ENV}, JSON-LD blocks=${jsonLdCount}, errors=${errors.length})`);
for (const err of errors.slice(0, 40)) {
  console.error('  !', err);
}
if (errors.length > 40) {
  console.error(`  ... and ${errors.length - 40} more`);
}
process.exit(errors.length ? 1 : 0);
