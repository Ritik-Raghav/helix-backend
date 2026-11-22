export function toPayment(summary) {
  if (!summary) return null;
  const { product } = summary;
  return {
    provider: summary.provider,
    environment: summary.environment,
    kind: summary.kind,
    status: summary.status,
    product: {
      name: product.name,
      description: product.description,
      amountMinor: product.priceMinor,
      currency: product.currency,
      interval: product.interval === "ONE_OFF" ? null : product.interval.toLowerCase(),
      inclusions: product.inclusions,
    },
  };
}
