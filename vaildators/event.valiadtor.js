import { z } from "zod";

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid ID.");
const isoDateSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date.")
  .transform((value) => new Date(value));

const categorySchema = z.enum([
  "tech",
  "academic",
  "social",
  "sports",
  "cultural",
  "religious",
  "other",
]);

export const createEventSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(2000),
    venue: objectIdSchema,
    startTime: isoDateSchema.refine(
      (date) => date > new Date(),
      "Start time must be in the future."
    ),
    endTime: isoDateSchema,
    category: categorySchema.optional().default("other"),
    capacity: z.coerce.number().int().positive().nullable().optional(),
    coverImage: z.string().url().nullable().optional(),
    tags: z.array(z.string().trim().max(30)).max(10).optional(),
    saveDraft: z.boolean().optional().default(false),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    venue: objectIdSchema.optional(),
    startTime: isoDateSchema.optional(),
    endTime: isoDateSchema.optional(),
    category: categorySchema.optional(),
    capacity: z.coerce.number().int().positive().nullable().optional(),
    coverImage: z.string().url().nullable().optional(),
    tags: z.array(z.string().trim().max(30)).max(10).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "At least one field is required.");

export const listEventsQuerySchema = z.object({
  category: categorySchema.optional(),
  upcoming: z.enum(["true", "false"]).optional(),
  search: z.string().trim().optional(),
});