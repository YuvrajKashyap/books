export const focuses = [
  "Wealth + Execution",
  "Identity + Discipline",
  "Behavior + Mental Models",
  "Misc.",
] as const;

export function byCategory(a: { focus: (typeof focuses)[number] }, b: { focus: (typeof focuses)[number] }) {
  return focuses.indexOf(a.focus) - focuses.indexOf(b.focus);
}
