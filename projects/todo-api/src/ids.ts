/** Returns the row id for the exact text the app returns, or null, which matches no row. */
export function toRowId(id: string): number | null {
  const rowId = Number(id);
  return Number.isSafeInteger(rowId) && String(rowId) === id ? rowId : null;
}
