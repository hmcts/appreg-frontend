export type ParsedReportCsv = {
  columns: string[];
  rows: string[][];
};

export function parseReportCsv(csv: string): ParsedReportCsv {
  const records: string[][] = [];
  const input = csv.replace(/^\uFEFF/, '');
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let recordHasContent = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === '') {
      inQuotes = true;
      recordHasContent = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
      recordHasContent = true;
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && input[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      records.push(row);
      row = [];
      field = '';
      recordHasContent = false;
    } else {
      field += char;
      recordHasContent = true;
    }
  }

  if (inQuotes) {
    throw new Error('CSV contains an unclosed quoted field');
  }

  if (recordHasContent || row.length) {
    row.push(field);
    records.push(row);
  }

  const headerRow = records[1];

  if (records[0]?.length === 1 && headerRow && headerRow.length > 1) {
    return {
      columns: headerRow,
      rows: records.slice(2),
    };
  }

  const [columns = [], ...rows] = records;
  return { columns, rows };
}
