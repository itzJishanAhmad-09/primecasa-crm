export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { INCLUDE, serialize, findLeadFor, leadData, calculateScore, replaceLeadTags } from '@/lib/leads';

export const GET = handle(async (_req, { params }) => {
  const u = await requireUser();
  return Response.json(serialize(await findLeadFor(u, (await params).id)));
});

export const PATCH = handle(async (req, { params }) => {
  const u = await requireUser();
  const existing = await findLeadFor(u, (await params).id);
  const body = await readJson(req);
  const data = await leadData(body, u, existing);
  const tagNames = data.tagNames;
  delete data.tagNames;

  if (data.stage && data.stage !== existing.stage) {
    if (data.stage === 'Site Visit') {
      data.score = calculateScore(existing.score || 0, 'Site Visit');
    } else if (data.stage === 'Won') {
      data.score = calculateScore(existing.score || 0, 'Won');
    }
  }

  const nextStage = data.stage || existing.stage;
  const lostReason = data.lostReason === undefined ? existing.lostReason : data.lostReason;
  if (nextStage === 'Lost' && !lostReason) throw new HttpError(400, 'A reason is required when marking a lead Lost');

  if (body.visit !== undefined && body.visited === undefined && body.visit !== (existing.visitDate?.toISOString().slice(0, 10) || '')) data.visited = false;
  const updated = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: existing.id }, data, include: INCLUDE });
    if (tagNames) await replaceLeadTags(tx, lead.id, tagNames);
    if (data.stage && data.stage !== existing.stage) {
      await tx.activity.create({
        data: {
          leadId: lead.id,
          actorId: u.id,
          type: 'STAGE_CHANGE',
          fromStage: existing.stage,
          toStage: data.stage,
          content: data.lostReason || existing.lostReason || null,
        },
      });
    }
    if (data.ownerId !== undefined && data.ownerId !== existing.ownerId) {
      await tx.activity.create({
        data: { leadId: lead.id, actorId: u.id, type: 'ASSIGNMENT', content: `Assigned to ${lead.owner?.name || 'Unassigned'}` },
      });
    }
    if (data.notes !== undefined && data.notes !== existing.notes) {
      await tx.activity.create({
        data: { leadId: lead.id, actorId: u.id, type: 'NOTE', content: data.notes || 'Notes cleared' },
      });
    }
    return tx.lead.findUnique({ where: { id: lead.id }, include: INCLUDE });
  });
  return Response.json(serialize(updated));
});

export const DELETE = handle(async (_req, { params }) => {
  const u = await requireUser();
  const existing = await findLeadFor(u, (await params).id);
  await prisma.lead.delete({ where: { id: existing.id } });
  return Response.json({ ok: true });
});