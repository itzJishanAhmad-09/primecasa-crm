export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, HttpError, readJson } from '@/lib/auth';
import { INCLUDE, OUTCOMES, serialize, findLeadFor, calculateScore } from '@/lib/leads';

export const POST = handle(async (req, { params }) => {
  const u = await requireUser();
  const lead = await findLeadFor(u, (await params).id);
  const body = await readJson(req);
  const outcome = body?.outcome;
  const note = body?.note;
  if (!OUTCOMES.includes(outcome)) throw new HttpError(400, 'Invalid outcome');
  if (note !== undefined && (typeof note !== 'string' || note.length > 2000)) {
    throw new HttpError(400, 'Call notes must be 2000 characters or fewer');
  }
  if (outcome === 'Not interested' && !String(note || '').trim()) {
    throw new HttpError(400, 'Add a Lost reason in the call notes');
  }

  const patch = {};
  let newScore = lead.score || 0;

  if (outcome === 'Connected' && lead.stage === 'New') {
    patch.stage = 'Contacted';
    newScore = calculateScore(newScore, 'Connected call');
  }
  if (outcome === 'Not interested') {
    patch.stage = 'Lost';
    patch.lostReason = String(note).trim();
  }
  if ((outcome === 'Callback requested' || outcome === 'No answer') && !lead.nextFollowUp) {
    const t = new Date(); t.setUTCDate(t.getUTCDate() + 1); t.setUTCHours(0, 0, 0, 0);
    patch.nextFollowUp = t;
  }
  
  patch.score = newScore;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.callLog.create({ data: { leadId: lead.id, agentId: u.id, outcome, note: note || null } });
    const result = await tx.lead.update({ where: { id: lead.id }, data: patch, include: INCLUDE });
    await tx.activity.create({
      data: {
        leadId: lead.id,
        actorId: u.id,
        type: 'CALL',
        content: `${outcome}${note ? `: ${note}` : ''}`,
        fromStage: result.stage === lead.stage ? null : lead.stage,
        toStage: result.stage === lead.stage ? null : result.stage,
      },
    });
    return tx.lead.findUnique({ where: { id: result.id }, include: INCLUDE });
  });
  return Response.json(serialize(updated), { status: 201 });
});