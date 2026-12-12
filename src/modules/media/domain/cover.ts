import { z } from "zod";

export const coverScenes = [
  "editor",
  "terminal",
  "lighthouse",
  "sailboat",
] as const;
export const coverPalettes = ["sunset", "lagoon", "lilac"] as const;
export const coverIdeaSchema = z.object({
  prompt: z.string().trim().min(1).max(600),
  locale: z.string().max(16),
});
const pigment = z.string().regex(/^#[0-9a-f]{6}$/i);
export const coverPlanSchema = z.object({
  palette: z.enum(coverPalettes),
  flip: z.boolean(),
  alt: z.string().trim().min(1).max(250),
  paths: z
    .array(
      z.object({
        d: z
          .string()
          .max(500)
          .regex(/^M[MLCQZ0-9.,\s-]+$/)
          .refine((d) => /\d/.test(d) && !/[0-9]{5}/.test(d)),
        fill: z.union([pigment, z.literal("none")]),
        stroke: pigment,
      }),
    )
    .min(1)
    .max(48),
});
export type CoverPlan = z.infer<typeof coverPlanSchema>;
