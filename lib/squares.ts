/**
 * Squares counted off column by column, `rows` to each: the outline of
 * those from number `from` on, `count` of them, one unit a square. Filled
 * with a pattern, thousands of them are a path of three boxes.
 */
export function squares(from: number, count: number, rows: number): string {
  const box = (column: number, row: number, wide: number, high: number) => (wide > 0 && high > 0 ? `M${column} ${row}h${wide}v${high}h-${wide}z` : "");
  let column = Math.floor(from / rows);
  const row = from % rows;
  const first = row ? Math.min(count, rows - row) : 0;
  let d = box(column, row, 1, first);
  if (row) column++;
  const full = Math.floor((count - first) / rows);
  d += box(column, 0, full, rows);
  return d + box(column + full, 0, 1, count - first - full * rows);
}
