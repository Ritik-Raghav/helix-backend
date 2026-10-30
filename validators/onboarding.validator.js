import { z } from "zod";

export const routeSchema = z.object({
  route: z.enum(["voyage", "non-voyage"], { error: "Please choose Voyage or Non-Voyage." }),
});
