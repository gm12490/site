import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

const PROD_BASE_URL = 'https://elixir-iib-training.github.io/site';
const DEFAULT_HEADER = '# If there are no upcoming events this panel is not shown in the homepage';
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    check: false,
    noGitHistory: false,
    eventsFile: path.resolve('_data/events.yml'),
    contentDir: path.resolve('src/content'),
    today: getTodayRome(),
    summaryFile: process.env.GITHUB_STEP_SUMMARY || '',
    githubOutput: process.env.GITHUB_OUTPUT || '',
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--check') opts.check = true;
    else if (arg === '--no-git-history') opts.noGitHistory = true;
    else if (arg === '--events-file' && i + 1 < argv.length) opts.eventsFile = path.resolve(argv[++i]);
    else if (arg === '--content-dir' && i + 1 < argv.length) opts.contentDir = path.resolve(argv[++i]);
    else if (arg === '--today' && i + 1 < argv.length) opts.today = argv[++i];
    else if (arg === '--summary-file' && i + 1 < argv.length) opts.summaryFile = argv[++i];
    else if (arg === '--github-output' && i + 1 < argv.length) opts.githubOutput = argv[++i];
    else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.today)) {
    throw new Error(`Invalid --today date "${opts.today}" (expected YYYY-MM-DD).`);
  }
  return opts;
}

function getTodayRome() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function toIsoDate(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const m = String(val).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function daysBetween(aIso, bIso) {
  const a = Date.parse(`${aIso}T00:00:00Z`);
  const b = Date.parse(`${bIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((a - b) / MS_PER_DAY));
}

function normTitle(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function extractFirstUrl(description) {
  const s = String(description || '');
  const md = s.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
  if (md) return md[1];
  const bare = s.match(/https?:\/\/[^\s)>\]]+/);
  return bare ? bare[0] : '';
}

function extractSiteSlug(url) {
  if (!url) return null;
  const m = url.trim().match(/^https?:\/\/[^/]+\/site\/([^/?#]+)/i);
  if (!m) return null;
  const raw = m[1].replace(/\.html$/i, '').replace(/\/+$/, '');
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function walkMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

function readFrontMatter(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const m = raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) {
    throw new Error(`Missing YAML front matter in ${filePath}`);
  }
  const data = parseYaml(m[1]);
  if (!data || typeof data !== 'object') {
    throw new Error(`Invalid YAML front matter in ${filePath}`);
  }
  return data;
}

function formatLocation(data) {
  if (data.mode === 'online') return 'online';
  const loc = data.location && typeof data.location === 'object' ? data.location : null;
  let value = '';
  if (loc?.city && loc?.country) value = `${String(loc.city).trim()}, ${String(loc.country).trim()}`;
  else if (loc?.display) value = String(loc.display).trim();
  else if (loc?.city) value = String(loc.city).trim();
  else if (loc?.venue) value = String(loc.venue).trim();
  else if (loc?.country) value = String(loc.country).trim();
  else if (data.mode === 'hybrid') value = 'online';
  else value = 'Italy';
  return value.replace(/\s+/g, ' ').trim() || 'Italy';
}

function formatYamlPlainOrQuoted(value) {
  const s = String(value);
  if (
    !s ||
    /^[\s?:[\]{}#&*!|>'"%@`,-]/.test(s) ||
    /:\s|\s#|\s$|[\r\n\t]/.test(s) ||
    /^(?:true|false|yes|no|null|~)$/i.test(s) ||
    /^[+-]?\d/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

function collectHistoricalIds(eventsFile, currentEntries, noGitHistory) {
  const idsByYear = new Map();
  const record = (rawId) => {
    const s = String(rawId ?? '').trim();
    const m = s.match(/^(\d{4})(\d{3,})$/);
    if (!m) return;
    const year = Number(m[1]);
    const seq = Number(m[2]);
    if (!Number.isSafeInteger(year) || !Number.isSafeInteger(seq)) return;
    const prev = idsByYear.get(year) || 0;
    if (seq > prev) idsByYear.set(year, seq);
  };

  for (const entry of currentEntries) {
    if (entry && typeof entry === 'object') record(entry.eventID);
  }

  if (!noGitHistory) {
    try {
      const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      const shallow = execFileSync('git', ['-C', repoRoot, 'rev-parse', '--is-shallow-repository'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (shallow === 'true') {
        console.warn('Warning: shallow git clone detected; historical deleted eventIDs may be invisible.');
      }
      const rel = path.relative(repoRoot, eventsFile).replace(/\\/g, '/');
      if (rel && !rel.startsWith('..')) {
        const log = execFileSync('git', ['-C', repoRoot, '--no-pager', 'log', '-p', '--', rel], {
          encoding: 'utf8',
          maxBuffer: 25 * 1024 * 1024,
          stdio: ['ignore', 'pipe', 'ignore'],
        });
        for (const match of log.matchAll(/^[+ -]\s*eventID:\s*(\d{7,})\b/gm)) {
          record(match[1]);
        }
      }
    } catch {
      console.warn('Warning: could not read git history for _data/events.yml; using current file entries only.');
    }
  }

  return idsByYear;
}

function matchEventToEntry(entry, candidates, usedSlugs) {
  const entryStart = toIsoDate(entry.startDate);
  const entryYear = entryStart.slice(0, 4);
  const entryUrl = normUrl(extractFirstUrl(entry.description));
  const entrySlug = extractSiteSlug(entryUrl);
  const available = candidates.filter((ev) => !usedSlugs.has(ev.urlSlug));

  if (entrySlug) {
    return (
      available.find((ev) => ev.urlSlug === entrySlug || ev.legacySlugs.includes(entrySlug)) || null
    );
  }

  if (entryUrl) {
    const byUrlExact = available.find(
      (ev) => ev.registrationUrl && normUrl(ev.registrationUrl) === entryUrl && ev.startDate === entryStart,
    );
    if (byUrlExact) return byUrlExact;

    const byUrlYear = available.find(
      (ev) =>
        ev.registrationUrl &&
        normUrl(ev.registrationUrl) === entryUrl &&
        ev.startDate.slice(0, 4) === entryYear,
    );
    if (byUrlYear) return byUrlYear;
  }

  const nt = normTitle(entry.name);
  if (nt && entryStart) {
    const byTitleExact = available.find((ev) => ev.normTitle === nt && ev.startDate === entryStart);
    if (byTitleExact) return byTitleExact;

    const byTitleClose = available
      .filter((ev) => ev.normTitle === nt && daysBetween(ev.startDate, entryStart) <= 7)
      .sort((a, b) => daysBetween(a.startDate, entryStart) - daysBetween(b.startDate, entryStart));
    if (byTitleClose.length > 0) return byTitleClose[0];
  }

  return null;
}

function writeGithubOutput(filePath, pairs) {
  if (!filePath) return;
  const lines = Object.entries(pairs).map(([k, v]) => `${k}=${v}`);
  fs.appendFileSync(filePath, `${lines.join('\n')}\n`, 'utf8');
}

function appendStepSummary(filePath, mode, added) {
  if (!filePath || added.length === 0) return;
  const heading =
    mode === 'write'
      ? '### `_data/events.yml` updated automatically'
      : '### `_data/events.yml` sync preview (no changes written)';
  const intro =
    mode === 'write'
      ? 'The following active event(s) were registered for homepage & `elixir-italy.org` syndication:'
      : 'When merged to `ELIXIR-IIB-training/site` (`main`), the following active event(s) will be appended automatically (set `syndicate: false` in front matter to skip):';
  const rows = added.map(
    (item) => `- \`${item.eventID}\` — **${item.name}** (${item.startDate} → ${item.endDate}, \`${item.urlSlug}\`)`,
  );
  fs.appendFileSync(filePath, `\n${heading}\n\n${intro}\n\n${rows.join('\n')}\n`, 'utf8');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const readOnly = opts.dryRun || opts.check;

  const hasFile = fs.existsSync(opts.eventsFile);
  const rawEventsYml = hasFile ? fs.readFileSync(opts.eventsFile, 'utf8') : `${DEFAULT_HEADER}\n`;
  const eol = rawEventsYml.includes('\r\n') ? '\r\n' : '\n';

  let parsedExisting;
  try {
    parsedExisting = parseYaml(rawEventsYml);
  } catch (err) {
    throw new Error(`Invalid YAML syntax in ${opts.eventsFile}: ${err.message}`);
  }
  if (parsedExisting !== null && !Array.isArray(parsedExisting)) {
    throw new Error(`${opts.eventsFile} must be a YAML list (or empty).`);
  }
  const existingEntries = Array.isArray(parsedExisting) ? parsedExisting : [];

  const mdFiles = [
    ...walkMarkdown(path.join(opts.contentDir, 'courses')),
    ...walkMarkdown(path.join(opts.contentDir, 'meetings')),
  ].sort();

  const allEvents = mdFiles.map((filePath) => {
    const data = readFrontMatter(filePath);
    const title = String(data.title || '').trim();
    const urlSlug = String(data.urlSlug || '').trim();
    const startDate = toIsoDate(data.startDate);
    const endDate = toIsoDate(data.endDate) || startDate;
    if (!title || !urlSlug || !startDate) {
      throw new Error(`Missing title/urlSlug/startDate in ${filePath}`);
    }
    return {
      filePath,
      title,
      normTitle: normTitle(title),
      urlSlug,
      legacySlugs: Array.isArray(data.legacySlugs) ? data.legacySlugs.map(String) : [],
      startDate,
      endDate,
      registrationUrl: data.registrationUrl ? String(data.registrationUrl).trim() : '',
      location: formatLocation(data),
      statusOverride: data.statusOverride ? String(data.statusOverride).trim() : '',
      archived: data.archived === true,
      syndicate: data.syndicate !== false,
    };
  });

  const matchedSlugs = new Set();
  for (const entry of existingEntries) {
    if (!entry || typeof entry !== 'object') continue;
    const match = matchEventToEntry(entry, allEvents, matchedSlugs);
    if (match) matchedSlugs.add(match.urlSlug);
  }

  const missing = allEvents
    .filter(
      (ev) =>
        ev.endDate >= opts.today &&
        ev.statusOverride !== 'closed' &&
        ev.statusOverride !== 'cancelled' &&
        !ev.archived &&
        ev.syndicate &&
        !matchedSlugs.has(ev.urlSlug),
    )
    .sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.endDate.localeCompare(b.endDate) ||
        a.urlSlug.localeCompare(b.urlSlug),
    );

  if (missing.length === 0) {
    console.log(`_data/events.yml is up to date (${existingEntries.length} entry/entries; 0 to add).`);
    writeGithubOutput(opts.githubOutput, { changed: 'false', added_count: '0', added_ids: '' });
    return;
  }

  const idsByYear = collectHistoricalIds(opts.eventsFile, existingEntries, opts.noGitHistory);
  const toAdd = missing.map((ev) => {
    const year = Number(ev.startDate.slice(0, 4));
    const nextSeq = (idsByYear.get(year) || 0) + 1;
    if (nextSeq > 999) {
      throw new Error(`Exceeded 999 events in year ${year}; widen YYYYNNN eventID scheme.`);
    }
    idsByYear.set(year, nextSeq);
    const eventID = year * 1000 + nextSeq;
    const infoUrl = `${PROD_BASE_URL}/${encodeURIComponent(ev.urlSlug)}`;
    const description = `[More info here](${infoUrl})`;
    return {
      urlSlug: ev.urlSlug,
      name: ev.title,
      eventID,
      startDate: ev.startDate,
      endDate: ev.endDate,
      description,
      location: ev.location,
    };
  });

  const blocks = toAdd.map((item) =>
    [
      `- name: ${JSON.stringify(item.name)}`,
      `  eventID: ${item.eventID}`,
      `  startDate: ${item.startDate}`,
      `  endDate: ${item.endDate}`,
      `  description: ${JSON.stringify(item.description)}`,
      `  location: ${formatYamlPlainOrQuoted(item.location)}`,
    ].join(eol),
  );

  const trimmedPrefix = rawEventsYml.replace(/(?:\r?\n)+$/, '') || DEFAULT_HEADER;
  const nextContent = `${trimmedPrefix}${eol}${eol}${blocks.join(`${eol}${eol}`)}${eol}`;

  // Validate candidate YAML before touching disk
  const verified = parseYaml(nextContent);
  if (!Array.isArray(verified) || verified.length !== existingEntries.length + toAdd.length) {
    throw new Error('Post-sync YAML verification failed: unexpected entry count.');
  }
  const seenIds = new Set();
  for (const entry of verified) {
    const id = String(entry?.eventID ?? '').trim();
    if (!id || seenIds.has(id)) {
      throw new Error(`Post-sync YAML verification failed: invalid or duplicate eventID "${id}".`);
    }
    seenIds.add(id);
  }
  for (let i = 0; i < toAdd.length; i++) {
    const expected = toAdd[i];
    const actual = verified[existingEntries.length + i];
    if (
      actual.name !== expected.name ||
      Number(actual.eventID) !== expected.eventID ||
      toIsoDate(actual.startDate) !== expected.startDate ||
      toIsoDate(actual.endDate) !== expected.endDate ||
      actual.description !== expected.description ||
      actual.location !== expected.location
    ) {
      throw new Error(`Post-sync YAML verification mismatch for ${expected.urlSlug}.`);
    }
  }

  const addedIds = toAdd.map((item) => String(item.eventID)).join(',');

  if (readOnly) {
    console.log(`Dry run: ${toAdd.length} active event(s) missing from _data/events.yml:`);
    for (const item of toAdd) {
      console.log(`  + eventID=${item.eventID} | ${item.startDate}..${item.endDate} | ${item.urlSlug} | ${item.name}`);
    }
    writeGithubOutput(opts.githubOutput, {
      changed: 'false',
      added_count: String(toAdd.length),
      added_ids: addedIds,
    });
    appendStepSummary(opts.summaryFile, 'preview', toAdd);
    if (opts.check) process.exit(2);
    return;
  }

  fs.mkdirSync(path.dirname(opts.eventsFile), { recursive: true });
  fs.writeFileSync(opts.eventsFile, nextContent, 'utf8');
  console.log(`Updated ${opts.eventsFile}: added ${toAdd.length} event(s) (${addedIds}).`);
  for (const item of toAdd) {
    console.log(`  + eventID=${item.eventID} | ${item.startDate}..${item.endDate} | ${item.urlSlug} | ${item.name}`);
  }
  writeGithubOutput(opts.githubOutput, {
    changed: 'true',
    added_count: String(toAdd.length),
    added_ids: addedIds,
  });
  appendStepSummary(opts.summaryFile, 'write', toAdd);
}

main();
