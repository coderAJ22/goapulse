import { z } from "zod";

export const incidentCategorySchema = z.enum([
  "overcrowding",
  "waste",
  "safety",
  "infrastructure",
  "traffic",
  "environment",
  "facility_issue",
  "other",
]);

export const createReportSchema = z.object({
  destination_id: z.string().uuid("Select a valid destination."),
  zone_id: z.string().uuid("Select a valid zone."),
  place_id: z.string().uuid().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(5, "Give a short title (at least 5 characters).")
    .max(120, "Keep the title under 120 characters."),
  description: z
    .string()
    .trim()
    .min(12, "Describe the issue clearly (at least 12 characters).")
    .max(1500, "Description must be under 1500 characters."),
  category: incidentCategorySchema,
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  photo_url: z
    .string()
    .url("Provide a valid photo URL.")
    .max(500)
    .refine((value) => /^https?:\/\//i.test(value), "Photo URL must use http or https.")
    .nullable()
    .optional(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;

export const itineraryStopSchema = z.object({
  place_id: z.string().uuid(),
  order: z.number().int().min(1),
  suggested_time: z.string().max(40).optional(),
  duration_min: z.number().int().min(15).max(720).optional(),
  note: z.string().max(300).optional(),
});

export const createItinerarySchema = z.object({
  destination_id: z.string().uuid(),
  title: z.string().trim().min(3, "Add a trip title.").max(120),
  visit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  preferences: z.record(z.unknown()).optional(),
  stops: z.array(itineraryStopSchema).min(1, "Include at least one stop.").max(30),
  notes: z.string().max(1000).nullable().optional(),
});

export const updateItinerarySchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  visit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  preferences: z.record(z.unknown()).optional(),
  stops: z.array(itineraryStopSchema).min(1).max(30).optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const generateItinerarySchema = z.object({
  destinationSlug: z.string().trim().min(1).default("goa"),
  durationDays: z.number().int().min(1).max(5).default(2),
  interests: z.array(z.string().trim().min(1)).max(8).default(["beach", "heritage"]),
  budget: z.enum(["budget", "balanced", "comfort"]).default("balanced"),
  pace: z.enum(["relaxed", "moderate", "packed"]).default("relaxed"),
  avoidHighPressure: z.boolean().default(true),
});

export type GenerateItineraryInput = z.infer<typeof generateItinerarySchema>;
