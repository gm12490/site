import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { getTodayRome } from './env';
import type { EnrichedEvent } from './events';

export interface RawSyndicatedEvent {
  name?: string;
  eventID?: number | string;
  startDate?: string | Date;
  endDate?: string | Date;
  description?: string;
  location?: string;
}

export interface SyndicatedItem {
  eventID: string;
  name: string;
  startDate: string;
  endDate: string;
  location: string;
  descriptionText: string;
  externalUrl?: string;
  externalLabel?: string;
  status: 'open' | 'ongoing';
  matchedEvent?: EnrichedEvent;
}

function toIsoDate(val: string | Date | undefined): string {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const s = String(val).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetween(aIso: string, bIso: string): number {
  const a = Date.parse(`${aIso}T00:00:00Z`);
  const b = Date.parse(`${bIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((a - b) / MS_PER_DAY));
}

function normTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function normUrl(url?: string): string {
  return String(url || '').trim().replace(/\/+$/, '');
}

function extractSiteSlug(url?: string): string | null {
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

function findMatchingEvent(
  name: string,
  startDate: string,
  externalUrl: string | undefined,
  allEvents: EnrichedEvent[],
  usedSlugs: Set<string>,
): EnrichedEvent | undefined {
  const available = allEvents.filter((ev) => !usedSlugs.has(ev.data.urlSlug));
  const entryUrl = normUrl(externalUrl);
  const entrySlug = extractSiteSlug(entryUrl);

  if (entrySlug) {
    return available.find(
      (ev) => ev.data.urlSlug === entrySlug || ev.data.legacySlugs.includes(entrySlug),
    );
  }

  const entryYear = startDate.slice(0, 4);
  if (entryUrl) {
    const byUrlExact = available.find(
      (ev) =>
        ev.data.registrationUrl &&
        normUrl(ev.data.registrationUrl) === entryUrl &&
        ev.data.startDate === startDate,
    );
    if (byUrlExact) return byUrlExact;

    const byUrlYear = available.find(
      (ev) =>
        ev.data.registrationUrl &&
        normUrl(ev.data.registrationUrl) === entryUrl &&
        ev.data.startDate.slice(0, 4) === entryYear,
    );
    if (byUrlYear) return byUrlYear;
  }

  const nt = normTitle(name);
  if (nt && startDate) {
    const byTitleExact = available.find(
      (ev) => normTitle(ev.data.title) === nt && ev.data.startDate === startDate,
    );
    if (byTitleExact) return byTitleExact;

    const byTitleClose = available
      .filter((ev) => normTitle(ev.data.title) === nt && daysBetween(ev.data.startDate, startDate) <= 7)
      .sort((a, b) => daysBetween(a.data.startDate, startDate) - daysBetween(b.data.startDate, startDate));
    if (byTitleClose.length > 0) return byTitleClose[0];
  }

  return undefined;
}

function parseDescription(raw?: string): { text: string; url?: string; label?: string } {
  const s = String(raw || '').trim();
  if (!s) return { text: '' };
  const linkMatch = s.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
  const text = s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (linkMatch) {
    return { text: text === linkMatch[1] ? '' : text, url: linkMatch[2], label: linkMatch[1] };
  }
  return { text };
}

export function getActiveSyndicatedEvents(
  allEvents: EnrichedEvent[],
  today = getTodayRome(),
): SyndicatedItem[] {
  const filePath = path.resolve('_data/events.yml');
  if (!fs.existsSync(filePath)) return [];

  const parsed = parse(fs.readFileSync(filePath, 'utf8')) as unknown;
  if (!Array.isArray(parsed)) return [];

  const usedSlugs = new Set<string>();
  const items: SyndicatedItem[] = [];
  for (const entry of parsed as RawSyndicatedEvent[]) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name || '').trim();
    const startDate = toIsoDate(entry.startDate);
    const endDate = toIsoDate(entry.endDate) || startDate;
    if (!name || !startDate) continue;
    if (endDate < today) continue;

    const desc = parseDescription(entry.description);
    const matched = findMatchingEvent(name, startDate, desc.url, allEvents, usedSlugs);
    if (matched) usedSlugs.add(matched.data.urlSlug);

    items.push({
      eventID: String(entry.eventID ?? ''),
      name,
      startDate,
      endDate,
      location: String(entry.location || '').trim(),
      descriptionText: desc.text,
      externalUrl: desc.url,
      externalLabel: desc.label,
      status: today >= startDate && today <= endDate ? 'ongoing' : 'open',
      matchedEvent: matched,
    });
  }

  return items.sort((a, b) => a.startDate.localeCompare(b.startDate));
}
