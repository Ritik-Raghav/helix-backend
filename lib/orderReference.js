import { randomInt } from "node:crypto";

export async function uniqueOrderReference(tx, prefix) {
  for (;;) {
    const referenceCode = `HLX-${prefix}-${randomInt(10_000, 100_000)}`;
    if (!(await tx.order.findUnique({ where: { referenceCode }, select: { id: true } }))) return referenceCode;
  }
}
