/** Human-readable size: 812 B, 1.4 KB, 50 MB (no trailing ".0"). */
export function formatBytes(n: number): string {
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${fmt(Math.round((n / 1024) * 10) / 10)} KB`
  return `${fmt(Math.round((n / 1024 / 1024) * 10) / 10)} MB`
}
