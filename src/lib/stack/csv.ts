// RFC 4180 CSV reading (PRD 11.1), written here rather than added as a dependency (CLAUDE.md working rules).
export type CsvRecord = { line: number; fields: string[] };
export type CsvResult = { ok: true; records: CsvRecord[] } | { ok: false; line: number };

/** Splits text into records. A record's `line` is the physical line it starts on. LF, CRLF and lone CR end a line. */
export function parseCsv(text: string): CsvResult {
  const records: CsvRecord[] = [];
  let line = 1;
  let i = 0;
  const s = text.startsWith('﻿') ? text.slice(1) : text;
  while (i < s.length) {
    const start = line;
    const fields: string[] = [];
    let field = '';
    let quoted = false;
    let quoteStart = line;
    let ended = false;
    while (i < s.length) {
      const ch = s[i]!;
      if (quoted) {
        if (ch === '"') {
          if (s[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            quoted = false;
            i += 1;
          }
        } else {
          if (ch === '\n' || (ch === '\r' && s[i + 1] !== '\n')) line += 1;
          field += ch;
          i += 1;
        }
        continue;
      }
      if (ch === '"' && field.trim() === '') {
        quoted = true;
        quoteStart = line;
        field = '';
        i += 1;
      } else if (ch === ',') {
        fields.push(field);
        field = '';
        i += 1;
      } else if (ch === '\r' || ch === '\n') {
        i += ch === '\r' && s[i + 1] === '\n' ? 2 : 1;
        line += 1;
        ended = true;
        break;
      } else {
        field += ch;
        i += 1;
      }
    }
    if (quoted) return { ok: false, line: quoteStart };
    fields.push(field);
    records.push({ line: start, fields });
    if (!ended) break;
  }
  return { ok: true, records };
}
