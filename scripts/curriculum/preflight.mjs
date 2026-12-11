import { pathToFileURL } from 'node:url';

export const TARGET_YEAR = '2027-28';
export const FIELDS = ['Publication Year(s)', 'Next Publication Status', 'Scheduling Method'];
const METHODS = ['Use all', 'Choose one', 'From topics'];

export function validateEditions(records, year) {
  if (year !== TARGET_YEAR) throw new Error('Unsupported publication year; review rollover configuration.');
  const ids = new Set();
  const report = { year, scanned: records.length, selected: 0, methods: Object.fromEntries(METHODS.map(m => [m, 0])), errors: { duplicateOrMissingId: 0, wrongYear: 0, missingOrInvalidMethod: 0, emptySelection: 0 } };
  for (const record of records) {
    if (!record.id || ids.has(record.id)) report.errors.duplicateOrMissingId++;
    ids.add(record.id);
    const f = record.fields ?? {};
    if (f['Next Publication Status'] !== 'Primary') continue;
    if (!Array.isArray(f['Publication Year(s)']) || !f['Publication Year(s)'].includes(year)) {
      report.errors.wrongYear++;
      continue;
    }
    report.selected++;
    const method = f['Scheduling Method'];
    if (!METHODS.includes(method)) report.errors.missingOrInvalidMethod++;
    else report.methods[method]++;
  }
  if (!report.selected) report.errors.emptySelection++;
  return { ...report, valid: Object.values(report.errors).every(n => n === 0) };
}

export async function readEditions(token, fetcher = fetch) {
  if (!token) throw new Error('Missing read-only Airtable credential.');
  const records = [], offsets = new Set();
  let offset;
  do {
    const url = new URL('https://api.airtable.com/v0/appzITUxxmM6cO5m1/tbllMhgf1I2bPasaW');
    for (const field of FIELDS) url.searchParams.append('fields[]', field);
    url.searchParams.set('pageSize', '100');
    if (offset) url.searchParams.set('offset', offset);
    const res = await fetcher(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30000), redirect: 'error' });
    if (!res.ok) throw new Error('Airtable read failed (HTTP ' + res.status + ').');
    const page = await res.json();
    if (!Array.isArray(page.records)) throw new Error('Invalid Airtable page.');
    records.push(...page.records);
    offset = page.offset;
    if (offset && (typeof offset !== 'string' || offsets.has(offset))) throw new Error('Invalid or repeated pagination cursor.');
    if (offset) offsets.add(offset);
    if (offset) await new Promise(resolve => setTimeout(resolve, 250));
  } while (offset);
  return records;
}

async function main() {
  const year = process.env.PUBLICATION_YEAR;
  if (year !== TARGET_YEAR) throw new Error('Unsupported publication year.');
  const report = validateEditions(await readEditions(process.env.AIRTABLE_CURRICULUM_READ_TOKEN), year);
  console.log(JSON.stringify(report, null, 2));
  if (!report.valid) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => { console.error('Curriculum preflight failed; check year, credential and Airtable access. No database changes made.'); process.exitCode = 1; });
}
