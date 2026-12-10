import { z } from "zod";

export const adjustmentsSchema = z.object({
  sessions: z.record(z.string(), z.coerce.number().int().min(0).max(99)).default({}),
  discount: z.coerce.number().int().min(0).default(0),
  factor_override: z.union([z.null(), z.coerce.number().min(0.1).max(5)]).default(null),
  note: z.string().max(300).default(""),
});

export const budgetInputsSchema = z.object({
  region: z.string().min(1),
  travel_days: z.coerce.number().int().min(0).max(365),
  grades: z.record(z.string(), z.string()).default({}),
  other_amount: z.union([z.null(), z.coerce.number().int().min(0)]).default(null),
});

const text = (max: number) => z.string().max(max);
export const proposalSchema = z
  .object({
    courses: z
      .record(
        z.string(),
        z.object({
          summary: text(1000).optional(),
          objectives: z.array(text(200)).max(10).optional(),
          curriculum: z.array(z.object({ module: text(200), hours: z.coerce.number().min(0).max(100) })).max(30).optional(),
          expected_effects: z.array(text(100)).max(10).optional(),
        }),
      )
      .default({}),
  })
  .default({ courses: {} });
