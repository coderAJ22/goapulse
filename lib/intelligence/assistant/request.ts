import { z } from "zod";
import { MAX_ANSWER_LENGTH, MAX_MESSAGES, MAX_QUESTION_LENGTH } from "./limits.ts";

export const chatRequestSchema = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(MAX_QUESTION_LENGTH) }),
        z.object({ role: z.literal("assistant"), content: z.string().trim().min(1).max(MAX_ANSWER_LENGTH) }),
      ])
    )
    .min(1)
    .max(MAX_MESSAGES)
    .refine(
      (messages) =>
        messages.length % 2 === 1 && messages.every((m, i) => m.role === (i % 2 === 0 ? "user" : "assistant")),
      "Must alternate between visitor and assistant, and end with a question."
    ),
  /** Zone open on the page. Only a slug is accepted, because it is placed in the prompt. */
  zone: z
    .string()
    .regex(/^[a-z0-9-]{1,100}$/)
    .optional(),
});
