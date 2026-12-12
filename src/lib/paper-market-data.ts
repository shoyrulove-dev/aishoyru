export function yesOutcomePrice(outcomes: unknown, prices: unknown): number | null {
  const list = (value: unknown): unknown[] => {
    try {
      const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  };
  const labels = list(outcomes);
  const values = list(prices);
  if (labels.length !== 2 || values.length !== 2 || !labels.some((x) => String(x).trim().toLowerCase() === "no")) return null;
  const index = labels.findIndex((x) => String(x).trim().toLowerCase() === "yes");
  const value = values[index];
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 && price <= 1 ? price : null;
}
