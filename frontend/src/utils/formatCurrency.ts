const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(
  value: string | number | null | undefined
): string {
  const numericValue = Number(value ?? 0);
  return usdFormatter.format(Number.isFinite(numericValue) ? numericValue : 0);
}
