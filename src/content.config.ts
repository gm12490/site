import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const eventSchema = z
  .object({
    title: z.string().min(1),
    urlSlug: z.string().min(1),
    legacySlugs: z.array(z.string()).default([]),
    category: z.enum(['course', 'meeting']),
    eventType: z.string().default('Training Course'),
    year: z.number().int().min(2015).max(2040),
    summary: z.string().default(''),
    displayDate: z.string().optional(),
    startDate: z
      .union([z.string(), z.date()])
      .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v))
      .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')),
    endDate: z
      .union([z.string(), z.date()])
      .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v))
      .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')),
    mode: z.enum(['onsite', 'online', 'hybrid']).default('onsite'),
    location: z
      .object({
        venue: z.string().optional(),
        city: z.string().optional(),
        postalCode: z
          .union([z.string(), z.number()])
          .transform((v) => String(v))
          .optional(),
        country: z.string().optional(),
        display: z.string().optional(),
      })
      .optional(),
    organizers: z.array(z.string()).default([]),
    organizersDisplay: z.string().optional(),
    instructors: z.array(z.string()).default([]),
    topics: z.array(z.string()).default([]),
    learningOutcomes: z.array(z.string()).default([]),
    targetAudience: z.array(z.string()).default([]),
    language: z.string().optional(),
    registrationUrl: z.string().url().optional(),
    tessUrl: z.string().url().optional(),
    schemaType: z.enum(['Course', 'Event']).optional(),
    bioschemas: z.boolean().default(true),
    syndicate: z.boolean().default(true),
    statusOverride: z.enum(['open', 'upcoming', 'closed', 'cancelled']).optional(),
    archived: z.boolean().default(false),
    featured: z.boolean().default(false),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });

const courses = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/courses' }),
  schema: eventSchema,
});

const meetings = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/meetings' }),
  schema: eventSchema,
});

export const collections = { courses, meetings };
export type EventData = z.infer<typeof eventSchema>;
