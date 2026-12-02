export const dynamic = 'force-dynamic';

import { handle, requireUser, HttpError, readJson } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { findLeadFor } from '@/lib/leads';
import { sendWhatsAppMessage } from '@/lib/whatsapp';

export const POST = handle(async (req) => {
  const user = await requireUser();
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const { leadId, text } = body;
  if (typeof text !== 'string' || !text.trim() || text.length > 4000) {
    throw new HttpError(400, 'A message between 1 and 4000 characters is required');
  }
  const lead = await findLeadFor(user, leadId);
  if (!lead || !lead.phone) throw new HttpError(400, 'Lead not found or has no phone number');

  const result = await sendWhatsAppMessage(lead.phone, text);

  const message = await prisma.message.create({
    data: {
      leadId: lead.id,
      direction: 'outbound',
      channel: 'whatsapp',
      content: text,
      status: 'sent',
      externalId: result.messages?.[0]?.id,
    },
  });

  return Response.json(message);
});
