/** Read a cell's primary value without contextual date age annotations. */
export function tableCellText(cell: Element | undefined): string {
  const date = cell?.querySelector(
    'app-application-list-age .contextual-date__date',
  );
  return (date?.textContent ?? cell?.textContent ?? '').trim();
}
