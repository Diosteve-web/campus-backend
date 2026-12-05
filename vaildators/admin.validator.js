import { z } from "zod";

export const updateRoleSchema = z.object({
  role: z.enum(["student", "organizer", "admin"], {
    errorMap: () => ({ message: "Role must be student, organizer, or admin." }),
  }),
});

export const banUserSchema = z.object({
  banned: z.boolean({ required_error: "Banned status is required." }),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(["student", "organizer", "admin"]).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listAdminEventsQuerySchema = z.object({
  status: z.enum(["all", "pending", "approved", "rejected", "draft", "cancelled"]).default("all"),
  category: z.enum(["tech", "academic", "social", "sports", "cultural", "religious", "other"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const reviewEventSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional().default(""),
});

export const verifyOrganizerSchema = z.object({
  verified: z.boolean(),
});