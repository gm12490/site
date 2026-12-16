import { SITE } from '../data/site';
import type { EventData } from '../content.config';

const PROD_ORIGIN = 'https://elixir-iib-training.github.io';
const PROD_BASE = '/site';

export function prodUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return clean === '/' ? `${PROD_ORIGIN}${PROD_BASE}/` : `${PROD_ORIGIN}${PROD_BASE}${clean}`;
}

export function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    url: prodUrl('/'),
    name: SITE.title,
    description: SITE.description,
    publisher: {
      '@type': 'Organization',
      name: 'ELIXIR-IT',
      url: 'https://elixir-italy.org/',
      logo: {
        '@type': 'ImageObject',
        url: prodUrl('/apple-touch-icon.png'),
      },
    },
  };
}

function buildLocation(data: EventData, pageUrl: string) {
  if (data.mode === 'online') {
    return {
      '@type': 'VirtualLocation',
      url: pageUrl,
    };
  }
  const loc = data.location;
  const address: Record<string, string> = {
    '@type': 'PostalAddress',
    addressLocality: loc?.city || loc?.display || 'Italy',
    addressCountry: loc?.country || 'Italy',
  };
  if (loc?.postalCode) address.postalCode = loc.postalCode;
  return {
    '@type': 'Place',
    name: loc?.venue || loc?.city || loc?.display || 'Italy',
    address,
  };
}

export function buildEventBioschemas(data: EventData, status: string) {
  const pageUrl = prodUrl(`/${data.urlSlug}`);
  const type = data.schemaType || (data.category === 'meeting' ? 'Event' : 'Course');
  const organizers = (data.organizers.length ? data.organizers : ['ELIXIR-IT']).map((name) => ({
    '@type': 'Organization',
    name,
  }));
  const eventStatus =
    status === 'cancelled'
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled';

  if (type === 'Event') {
    const obj: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Event',
      'http://purl.org/dc/terms/conformsTo': {
        '@id': 'https://bioschemas.org/profiles/Event/0.2-DRAFT-2019_06_14',
        '@type': 'CreativeWork',
      },
      '@id': pageUrl,
      url: pageUrl,
      name: data.title,
      description: data.summary || `${data.eventType} organised by ELIXIR-IT.`,
      eventStatus,
      organizer: organizers,
      startDate: data.startDate,
      endDate: data.endDate,
      location: buildLocation(data, pageUrl),
    };
    if (data.topics.length) obj.keywords = data.topics.join(', ');
    if (data.registrationUrl) obj.sameAs = data.registrationUrl;
    return obj;
  }

  const instance: Record<string, unknown> = {
    '@type': 'CourseInstance',
    'http://purl.org/dc/terms/conformsTo': {
      '@id': 'https://bioschemas.org/profiles/CourseInstance/1.0-RELEASE',
      '@type': 'CreativeWork',
    },
    '@id': `${pageUrl}#instance`,
    url: pageUrl,
    ...(data.registrationUrl ? { sameAs: data.registrationUrl } : {}),
    courseMode: data.mode,
    eventStatus,
    startDate: data.startDate,
    endDate: data.endDate,
    location: buildLocation(data, pageUrl),
  };

  if (data.instructors.length) {
    instance.instructor = data.instructors.map((name) => ({
      '@type': 'Person',
      name,
    }));
  }

  const course: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    'http://purl.org/dc/terms/conformsTo': {
      '@id': 'https://bioschemas.org/profiles/Course/1.0-RELEASE',
      '@type': 'CreativeWork',
    },
    '@id': pageUrl,
    url: pageUrl,
    name: data.title,
    description: data.summary || `${data.eventType} organised by ELIXIR-IT.`,
    provider: {
      '@type': 'Organization',
      name: 'ELIXIR-IT',
      sameAs: 'https://elixir-italy.org/',
    },
    organizer: organizers,
    hasCourseInstance: instance,
  };

  if (data.language) course.inLanguage = data.language;
  if (data.targetAudience.length) {
    course.audience = {
      '@type': 'Audience',
      audienceType: data.targetAudience.join(', '),
    };
  }
  if (data.topics.length) course.keywords = data.topics.join(', ');
  if (data.learningOutcomes.length) course.teaches = data.learningOutcomes;

  return course;
}
