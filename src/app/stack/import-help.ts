// Plain-language help for the import page (review 2026-12-15, item 11; D-093). Display only: the rules themselves are
// the importer's (src/lib/stack/importer.ts, PRD 11.1), and tests/stack/import-help.test.ts checks every example below
// against them, so this text cannot drift from what the preview does. No runtime imports: the client form uses it.

/** Where the sample file is served from (`public/`). It is the PRD 11.2 file byte for byte: invented vendors, example.com. */
export const IMPORT_SAMPLE_PATH = '/samples/stackline-import-sample.csv';

export type ColumnHelp = {
  columns: readonly string[];
  required: boolean;
  accepted: string;
  /** Values that preview with no error or warning in these columns (checked by test). */
  accepts: readonly string[];
  /** Values that preview with an error in these columns (checked by test). */
  refuses: readonly string[];
};

export const COLUMN_HELP: readonly ColumnHelp[] = [
  { columns: ['vendor', 'product'], required: true, accepted: '1 to 80 characters.', accepts: ['Mailorra', 'x'.repeat(80)], refuses: ['x'.repeat(81)] },
  {
    columns: ['capabilities'],
    required: true,
    accepted: 'One or more capability ids, names or aliases from the list below, any case, separated by semicolons.',
    accepts: ['cms', 'Email campaigns; Marketing automation', 'landing pages;cms'],
    refuses: ['podcasting'],
  },
  {
    columns: ['owner_email'],
    required: false,
    accepted: 'The email of a person on record, any case. Blank, or an email not on record, leaves the tool with no owner (a warning, not an error). An inactive person is kept as the owner, with a warning.',
    accepts: ['ana.ruiz@example.com', 'ANA.RUIZ@example.com'],
    refuses: [],
  },
  { columns: ['renewal_date'], required: true, accepted: 'YYYY-MM-DD or M/D/YYYY, a real date from 2000 to 2099. For example 2027-06-01 or 6/1/2027.', accepts: ['2027-06-01', '6/1/2027', '2000-01-01', '12/31/2099'], refuses: ['2027-02-30', '1999-12-31', '2027/06/01'] },
  { columns: ['notice_days'], required: true, accepted: 'A whole number from 1 to 365.', accepts: ['1', '30', '365'], refuses: ['0', '366', 'thirty'] },
  { columns: ['notice_basis'], required: false, accepted: 'calendar or business, any case. Blank means calendar.', accepts: ['', 'calendar', 'Business'], refuses: ['weekdays'] },
  {
    columns: ['seats_purchased', 'seats_assigned', 'seats_active'],
    required: false,
    accepted: 'Whole numbers from 0 to 1,000,000, purchased at least assigned and assigned at least active. All three are required when licence_model is per_seat and ignored when it is flat.',
    accepts: ['0', '25', '1000000'],
    refuses: ['1000001', '25.5'],
  },
  {
    columns: ['annual_cost'],
    required: true,
    accepted: 'Dollars: an optional $, digits with optional commas in groups of three, and optional cents. For example $48,000.00 or 18000; an amount with commas goes in double quotes in the file, as "$48,000.00". At most $21,474,836.47.',
    accepts: ['$48,000.00', '18000', '3,600', '$21,474,836.47'],
    refuses: ['9.000,50', '$21,474,836.48', 'USD 100'],
  },
  { columns: ['licence_model'], required: true, accepted: 'per_seat or flat, any case.', accepts: ['per_seat', 'FLAT'], refuses: ['per seat', 'site'] },
  { columns: ['auto_renew'], required: false, accepted: 'yes, true, y or 1; or no, false, n or 0; any case. Blank means yes.', accepts: ['', 'yes', 'True', 'n', '0'], refuses: ['maybe'] },
];

/** One sentence per import code (PRD 11.1, D-082, D-044). The code itself stays on screen beside it. */
export const IMPORT_CODE_TEXT: Readonly<Record<string, string>> = {
  CSV_MALFORMED: 'A quoted field is never closed, so the file cannot be read.',
  MISSING_COLUMN: 'A required column is missing from the header.',
  DUPLICATE_COLUMN: 'The header names a column more than once.',
  UNKNOWN_COLUMN: 'The import does not use this column; it is ignored.',
  BAD_ROW_SHAPE: 'This line has a different number of fields from the header, so nothing else on it was checked. A value that holds a comma must be in double quotes.',
  MISSING_FIELD: 'A required value is blank.',
  BAD_VALUE: 'Not one of the accepted values, or longer than allowed.',
  UNKNOWN_CAPABILITY: 'No capability in the taxonomy has this id, name or alias.',
  NO_OWNER: 'No owner email, so the tool will have no owner.',
  OWNER_UNKNOWN: 'No person on record has this email, so the tool will have no owner.',
  OWNER_INACTIVE: 'The owner is on record but marked inactive.',
  BAD_DATE: 'Not a real date written as YYYY-MM-DD or M/D/YYYY, from 2000 to 2099.',
  BAD_INTEGER: 'Not a whole number in the accepted range.',
  BAD_MONEY: 'Not an amount the import can read, or more than $21,474,836.47.',
  SEATS_INCONSISTENT: 'Seats must run purchased, then assigned, then active, each no larger than the one before.',
  DUPLICATE_TOOL: 'Another row in this file, or an active tool already in the inventory, has the same vendor and product.',
};

/** A sentence for a code, or the code's words if a new code ever arrives without one. */
export const importCodeText = (code: string) => IMPORT_CODE_TEXT[code] ?? code.replaceAll('_', ' ');
