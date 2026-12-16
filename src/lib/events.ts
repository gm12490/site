import { getCollection, type CollectionEntry } from 'astro:content';
import { getTodayRome } from './env';
import { SITE } from '../data/site';

export type AnyEventEntry = CollectionEntry<'courses'> | CollectionEntry<'meetings'>;
export type EventStatus = 'open' | 'ongoing' | 'upcoming' | 'closed' | 'cancelled';

export interface EnrichedEvent {
  entry: AnyEventEntry;
  data: AnyEventEntry['data'];
  status: EventStatus;
  href: string;
}

export function computeStatus(data: AnyEventEntry['data'], today = getTodayRome()): EventStatus {
  if (data.statusOverride === 'cancelled') return 'cancelled';
  if (data.statusOverride === 'closed') return 'closed';
  if (today > data.endDate) return 'closed';
  if (today >= data.startDate && today <= data.endDate) return 'ongoing';
  if (data.statusOverride === 'open') return 'open';
  if (data.statusOverride === 'upcoming') return 'upcoming';
  if (data.archived) return 'closed';
  return data.registrationUrl ? 'open' : 'upcoming';
}

export function statusLabel(status: EventStatus): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'ongoing':
      return 'Ongoing';
    case 'upcoming':
      return 'Upcoming';
    case 'cancelled':
      return 'Cancelled';
    case 'closed':
      return 'Completed';
  }
}

export function modeLabel(mode: 'onsite' | 'online' | 'hybrid'): string {
  switch (mode) {
    case 'online':
      return 'Online';
    case 'hybrid':
      return 'Hybrid';
    case 'onsite':
      return 'In person';
  }
}

export function formatDateRange(startIso: string, endIso: string): string {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const s = new Date(Date.UTC(sy, sm - 1, sd));
  const e = new Date(Date.UTC(ey, em - 1, ed));
  const fmtMonthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fmtDayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fmtFull = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  if (startIso === endIso) return fmtFull.format(s);
  if (sy === ey && sm === em) {
    return `${String(sd).padStart(2, '0')}–${String(ed).padStart(2, '0')} ${fmtMonthYear.format(s)}`;
  }
  if (sy === ey) {
    return `${fmtDayMonth.format(s)} – ${fmtDayMonth.format(e)} ${sy}`;
  }
  return `${fmtDayMonth.format(s)} ${sy} – ${fmtDayMonth.format(e)} ${ey}`;
}

export function formatShortLocation(data: AnyEventEntry['data']): string {
  if (data.mode === 'online') return 'Online';
  const loc = data.location;
  if (!loc) return 'Italy';
  if (loc.city && loc.country) return `${loc.city}, ${loc.country}`;
  if (loc.display) return loc.display;
  if (loc.city) return loc.city;
  if (loc.venue) return loc.venue;
  return loc.country || 'Italy';
}

export function formatLanguage(code?: string): string | null {
  if (!code) return null;
  const lc = code.toLowerCase();
  if (lc.startsWith('en')) return 'English';
  if (lc.startsWith('it')) return 'Italian';
  if (lc.startsWith('fr')) return 'French';
  return code;
}

export function formatOrganizers(data: AnyEventEntry['data']): string {
  if (data.organizersDisplay) return data.organizersDisplay;
  if (data.organizers.length > 0) return data.organizers.join(', ');
  return 'ELIXIR-IT';
}

export function yearListHref(category: 'course' | 'meeting', year: number): string {
  const base = category === 'course' ? 'training_courses' : 'meetings_workshops';
  return year === SITE.currentYear ? `/${base}` : `/${base}_${year}`;
}

function enrich(entries: AnyEventEntry[]): EnrichedEvent[] {
  const today = getTodayRome();
  return entries.map((entry) => ({
    entry,
    data: entry.data,
    status: computeStatus(entry.data, today),
    href: `/${entry.data.urlSlug}`,
  }));
}

export async function getAllCourses(): Promise<EnrichedEvent[]> {
  const entries = await getCollection('courses');
  return enrich(entries).sort((a, b) => b.data.startDate.localeCompare(a.data.startDate));
}

export async function getAllMeetings(): Promise<EnrichedEvent[]> {
  const entries = await getCollection('meetings');
  return enrich(entries).sort((a, b) => b.data.startDate.localeCompare(a.data.startDate));
}

export async function getAllEvents(): Promise<EnrichedEvent[]> {
  const [courses, meetings] = await Promise.all([getAllCourses(), getAllMeetings()]);
  return [...courses, ...meetings].sort((a, b) => b.data.startDate.localeCompare(a.data.startDate));
}
