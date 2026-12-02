export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { normalizePhone } from '@/lib/leads';
import ExcelJS from 'exceljs';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') {
      field += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (!quoted && char === ',') {
      row.push(field.trim());
      field = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) throw new HttpError(400, 'CSV contains an unclosed quoted field');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

async function parseWorkbook(file) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await file.arrayBuffer()));
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new HttpError(400, 'The workbook has no worksheets');
  if (sheet.rowCount > 2001) throw new HttpError(400, 'A maximum of 2000 leads can be imported at once');

  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = [];
    for (let column = 1; column <= sheet.columnCount; column += 1) {
      let value = row.getCell(column).value;
      if (value instanceof Date) value = value.toISOString().slice(0, 10);
      else if (value && typeof value === 'object') {
        if (Array.isArray(value.richText)) value = value.richText.map((part) => part.text).join('');
        else if (value.text !== undefined) value = value.text;
        else if (value.result !== undefined) value = value.result;
        else value = '';
      }
      values.push(String(value ?? '').trim());
    }
    if (values.some(Boolean)) rows.push(values);
  });
  return rows;
}

export const POST = handle(async (req) => {
  const u = await requireUser();
  const contentType = req.headers.get('content-type') || '';
  let rows;
  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
      throw new HttpError(400, 'Upload a CSV or XLSX file');
    }
    if (file.size > 2_000_000) throw new HttpError(400, 'The file must be 2 MB or smaller');
    const fileName = String(file.name || '').toLowerCase();
    if (fileName.endsWith('.csv')) rows = parseCsv(await file.text());
    else if (fileName.endsWith('.xlsx')) rows = await parseWorkbook(file);
    else throw new HttpError(400, 'Only CSV and XLSX files are supported');
  } else {
    const body = await readJson(req);
    if (typeof body?.text !== 'string' || !body.text.trim() || body.text.length > 2_000_000) {
      throw new HttpError(400, 'CSV text is required and must be 2 MB or smaller');
    }
    rows = parseCsv(body.text);
  }
  const header = rows[0]?.map((value) => value.toLowerCase());
  const hasHeader = header?.includes('name') && header.includes('phone');
  const columns = hasHeader
    ? { name: header.indexOf('name'), phone: header.indexOf('phone'), project: header.indexOf('project'), budget: header.indexOf('budget'), source: header.indexOf('source') }
    : { name: 0, phone: 1, project: 2, budget: -1, source: 3 };
  const dataRows = rows.slice(hasHeader ? 1 : 0);
  if (dataRows.length > 2000) throw new HttpError(400, 'A maximum of 2000 leads can be imported at once');

  const importRows = [];
  const invalidRows = [];
  const seen = new Set();
  let duplicates = 0;
  dataRows.forEach((row, index) => {
    const get = (column) => column >= 0 ? row[column] || '' : '';
    const name = get(columns.name).trim();
    try {
      if (!name || name.length > 120) throw new Error('Name is required and must be 120 characters or fewer');
      const phone = normalizePhone(get(columns.phone));
      if (seen.has(phone)) {
        duplicates += 1;
        return;
      }
      seen.add(phone);
      importRows.push({
        data: {
          name,
          phone,
          project: get(columns.project).slice(0, 300) || null,
          budget: get(columns.budget).slice(0, 100) || null,
          source: get(columns.source).slice(0, 80) || 'Website',
          ownerId: u.role === 'ADMIN' ? null : u.id,
          createdById: u.id,
        },
      });
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      invalidRows.push({ row: index + (hasHeader ? 2 : 1), reason: error.message });
    }
  });

  const existingPhones = new Set();
  for (let i = 0; i < importRows.length; i += 100) {
    const chunk = importRows.slice(i, i + 100);
    const existing = await prisma.lead.findMany({
      where: {
        OR: chunk.flatMap(({ data }) => [
          { phone: data.phone },
          { phone: { endsWith: data.phone } },
        ]),
      },
      select: { phone: true },
    });
    for (const row of existing) {
      const digits = row.phone.replace(/\D/g, '');
      const normalized = digits.length === 12 && digits.startsWith('91')
        ? digits.slice(2)
        : digits.length === 11 && digits.startsWith('0')
          ? digits.slice(1)
          : digits;
      existingPhones.add(normalized);
    }
  }
  const newRows = importRows.filter(({ data }) => {
    if (existingPhones.has(data.phone)) {
      duplicates += 1;
      return false;
    }
    return true;
  });
  let imported = 0;
  if (newRows.length) {
    const inserted = await prisma.$transaction(async (tx) => {
      const created = await tx.lead.createManyAndReturn({
        data: newRows.map(({ data }) => data),
        skipDuplicates: true,
        select: { id: true },
      });
      if (created.length) {
        await tx.activity.createMany({
          data: created.map(({ id }) => ({
            leadId: id,
            actorId: u.id,
            type: 'LEAD_CREATED',
            content: 'Lead imported',
          })),
        });
      }
      return created;
    });
    imported = inserted.length;
    duplicates += newRows.length - imported;
  }
  return Response.json({ imported, duplicates, invalid: invalidRows.length, invalidRows: invalidRows.slice(0, 50) });
});

