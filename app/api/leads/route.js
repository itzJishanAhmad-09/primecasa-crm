export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { INCLUDE, serialize, scope, leadData, replaceLeadTags } from '@/lib/leads';

export const GET = handle(async () => {
  const u = await requireUser();
  const rows = await prisma.lead.findMany({ where: scope(u), include: INCLUDE, orderBy: { createdAt: 'desc' } });
  return Response.json(rows.map(serialize));
});

export const POST = handle(async (req) => {
  const u = await requireUser();
  const body = await readJson(req);
  const data = await leadData(body, u);
  const tagNames = data.tagNames;
  delete data.tagNames;
  if (!data.name) throw new HttpError(400, 'Name is required');
  if (!data.phone) throw new HttpError(400, 'A phone number is required');
  if (u.role === 'AGENT') data.ownerId = u.id;
  data.createdById = u.id;

  let lead;
  try {
    lead = await prisma.$transaction(async (tx) => {
      const created = await tx.lead.create({ data, include: INCLUDE });
      if (tagNames) await replaceLeadTags(tx, created.id, tagNames);
      await tx.activity.create({
        data: { leadId: created.id, actorId: u.id, type: 'LEAD_CREATED', content: 'Lead created' },
      });
      return tx.lead.findUnique({ where: { id: created.id }, include: INCLUDE });
    });
  } catch (error) {
    if (error && error.code === 'P2002') throw new HttpError(409, 'A lead with this phone number already exists');
    throw error;
  }
  return Response.json(serialize(lead), { status: 201 });
});

