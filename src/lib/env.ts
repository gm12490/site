import { execSync } from 'node:child_process';

export const SITE_ENV = process.env.SITE_ENV || 'staging';
export const IS_PRODUCTION = SITE_ENV === 'production';
export const IS_STAGING = !IS_PRODUCTION;
export const BASE_PATH = (import.meta.env.BASE_URL || '/site').replace(/\/$/, '');
export const REPO_NWO = process.env.GITHUB_REPOSITORY || 'gm12490/site';

export function withBase(path: string): string {
  if (!path) return `${BASE_PATH}/`;
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean === '/') return `${BASE_PATH}/`;
  if (clean.startsWith(`${BASE_PATH}/`) || clean === BASE_PATH) return clean;
  return `${BASE_PATH}${clean}`;
}

export function getTodayRome(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function resolveLastUpdated(): string {
  try {
    const out = execSync('git log -1 --format=%cs', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(out)) return out;
  } catch {
    // Fallback below
  }
  return getTodayRome();
}

export const LAST_UPDATED_ISO = resolveLastUpdated();

export function formatLastUpdated(): string {
  const [y, m, d] = LAST_UPDATED_ISO.split('-').map(Number);
  if (!y || !m || !d) return LAST_UPDATED_ISO;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
