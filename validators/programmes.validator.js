import { z } from "zod";

export const programmeParamsSchema = z.object({ slug: z.enum(["cellular-advantage", "sacred-vitality"]) });

export const taskParamsSchema = z.object({ taskId: z.uuid() });

export const taskBodySchema = z.object({ done: z.boolean() });
