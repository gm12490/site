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

function normTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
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

  const byTitle = new Map<string, EnrichedEvent>();
  for (const ev of allEvents) {
    byTitle.set(normTitle(ev.data.title), ev);
  }

  const items: SyndicatedItem[] = [];
  for (const entry of parsed as RawSyndicatedEvent[]) {
    if (!entry || typeof entry !== 'object') continue;
    const name = String(entry.name || '').trim();
    const startDate = toIsoDate(entry.startDate);
    const endDate = toIsoDate(entry.endDate) || startDate;
    if (!name || !startDate) continue;
    if (endDate < today) continue;

    const desc = parseDescription(entry.description);
    const matched =
      byTitle.get(normTitle(name)) ||
      (desc.url ? allEvents.find((ev) => ev.data.registrationUrl === desc.url) : undefined);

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
