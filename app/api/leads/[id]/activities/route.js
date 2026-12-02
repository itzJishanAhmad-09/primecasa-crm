export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, readJson, HttpError } from '@/lib/auth';
import { findLeadFor } from '@/lib/leads';

export const GET = handle(async (_req, { params }) => {
  const user = await requireUser();
  const lead = await findLeadFor(user, (await params).id);
  const activities = await prisma.activity.findMany({
    where: { leadId: lead.id },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return Response.json(activities);
});

export const POST = handle(async (req, { params }) => {
  const user = await requireUser();
  const lead = await findLeadFor(user, (await params).id);
  const body = await readJson(req);
  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  if (!content || content.length > 5000) {
    throw new HttpError(400, 'A note between 1 and 5000 characters is required');
  }
  const activity = await prisma.activity.create({
    data: { leadId: lead.id, actorId: user.id, type: 'NOTE', content },
    include: { actor: { select: { id: true, name: true } } },
  });
  return Response.json(activity, { status: 201 });
});
