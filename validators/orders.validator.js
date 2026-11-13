import { z } from "zod";
import { addressSchema } from "./diagnostics.validator.js";

export const orderParamsSchema = z.object({
  orderId: z.uuid(),
});

export const ringSizeSchema = z.object({ size: z.number().int() });

export const ringAddressSchema = z.object({ address: addressSchema });
