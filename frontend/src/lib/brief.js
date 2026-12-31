import { z } from 'zod'
import rules from '../../../backend/app/schemas/brief.json'

export const briefRules = rules
export const briefCharacterCount = (value) => Array.from(value.trim()).length

function field(rule) {
  return z
    .string()
    .trim()
    .superRefine((text, ctx) => {
      // Count Unicode code points like Pydantic, including for non-BMP characters.
      const length = briefCharacterCount(text)
      if (length < rule.min) ctx.addIssue({ code: 'custom', message: rule.short })
      if (length > rule.max) ctx.addIssue({ code: 'custom', message: rule.long })
    })
}

export const briefSchema = z.object({
  title: field(rules.title),
  brief: field(rules.brief),
})

// A successful HTTP response can still be empty or malformed. Only open a usable design.
const text = z.string().trim().min(1)
export const designSchema = z.object({
  version: z.literal(1),
  goal: text,
  users: z.array(text).min(1),
  success_check: text,
  review: z
    .object({
      assumptions: z.array(
        z.object({
          statement: text,
          source: text,
          decision: z.enum(['confirmed', 'deferred']).nullish(),
        }),
      ),
      open_questions: z.array(
        z.object({
          question: text,
          source: text,
          answer: text.nullish(),
          deferred: z.boolean().optional(),
        }),
      ),
      constraints: z.array(z.object({ source: text, acceptance_check: text.nullish() })),
      unverified_suggestions: z.number().int().nonnegative().optional(),
      coverage_truncated: z.boolean().optional(),
    })
    .nullish(),
  workflow: z
    .array(
      z.object({
        actor: text,
        action: text,
        source: text,
        kind: z.enum([
          'approval',
          'booking',
          'payment',
          'lookup',
          'notification',
          'request',
          'task',
        ]),
        component: text,
        record: text,
        rule: text,
        acceptance_check: text,
      }),
    )
    .min(1),
})
