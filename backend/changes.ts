// Postgres returns a date column as a Date at UTC midnight, while the editor
// sends "YYYY-MM-DD". Compare both as text so an untouched date stays quiet.
const text = (value: unknown) =>
  value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value ?? "");

export function changedFields(
  old: Record<string, unknown>,
  next: Record<string, unknown>,
) {
  return Object.keys(next).filter((key) => text(old[key]) !== text(next[key]));
}
