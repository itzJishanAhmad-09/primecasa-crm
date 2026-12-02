export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser } from '@/lib/auth';
import { findLeadFor } from '@/lib/leads';

export const GET = handle(async (_req, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const lead = await findLeadFor(user, id);
  const messages = await prisma.message.findMany({
    where: { leadId: lead.id },
    orderBy: { createdAt: 'asc' },
  });
  return Response.json(messages);
});