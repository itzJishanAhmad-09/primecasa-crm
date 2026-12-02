import { prisma } from './db';
import { HttpError } from './auth';

export const STAGES = ['New', 'Contacted', 'Interested', 'Site Visit', 'Negotiation', 'Won', 'Lost'];
export const OUTCOMES = ['Connected', 'No answer', 'Busy', 'Callback requested', 'Not interested'];

export const INCLUDE = {
  owner: true,
  calls: { include: { agent: true }, orderBy: { createdAt: 'asc' } },
  activities: {
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  },
  tags: { include: { tag: true } },
};

const IST = 'Asia/Kolkata';
const day = (x) => (x ? x.toISOString().slice(0, 10) : '');
export const toDate = (s) => (s ? new Date(s + 'T00:00:00Z') : null);

export const serialize = (l) => ({
  id: l.id, name: l.name, phone: l.phone, project: l.project || '', budget: l.budget || '',
  source: l.source, stage: l.stage, owner: l.owner?.name || '', ownerId: l.ownerId,
  next: day(l.nextFollowUp), visit: day(l.visitDate), visited: l.visited, notes: l.notes || '',
  lostReason: l.lostReason || '', propertyId: l.propertyId,
  tags: (l.tags || []).map(({ tag }) => tag.name),
  score: l.score || 0, // NEW: Include score
  created: l.createdAt.toLocaleDateString('en-CA', { timeZone: IST }),
  calls: (l.calls || []).map((c) => ({
    date: c.createdAt.toLocaleDateString('en-CA', { timeZone: IST }),
    time: c.createdAt.toLocaleTimeString('en-GB', { timeZone: IST, hour: '2-digit', minute: '2-digit' }),
    outcome: c.outcome, note: c.note || '', by: c.agent?.name || '',
  })),
  activities: (l.activities || []).map((activity) => ({
    id: activity.id,
    type: activity.type,
    content: activity.content || '',
    fromStage: activity.fromStage,
    toStage: activity.toStage,
    actor: activity.actor?.name || '',
    createdAt: activity.createdAt.toISOString(),
  })),
});

export const scope = (u) => {
  if (u.role === 'ADMIN') return {};
  if (u.role === 'MANAGER') {
    return {
      OR: [
        { ownerId: u.id },
        { createdById: u.id },
        { owner: { is: { managerId: u.id } } },
      ],
    };
  }
  return { ownerId: u.id };
};

export async function findLeadFor(u, id) {
  const leadId = Number(id);
  if (!Number.isSafeInteger(leadId) || leadId < 1) throw new HttpError(404, 'Lead not found');
  const lead = await prisma.lead.findFirst({ where: { id: leadId, ...scope(u) }, include: INCLUDE });
  if (!lead) throw new HttpError(404, 'Lead not found');
  return lead;
}

// Helper to calculate score based on action
export function calculateScore(currentScore, action) {
  let score = currentScore;
  if (action === 'Connected call') score += 10;
  if (action === 'Site Visit') score += 25;
  if (action === 'Won') score += 50;
  return score;
}

export function normalizePhone(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new HttpError(400, 'A valid 10-digit Indian phone number is required');
  }
  let digits = String(value).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new HttpError(400, 'A valid 10-digit Indian phone number is required');
  }
  return digits;
}

async function resolveOwner(value, u) {
  if (value === '' || value === null) return null;
  const where = { active: true };
  if (Number.isSafeInteger(Number(value)) && String(value).trim() !== '') {
    where.id = Number(value);
  } else if (typeof value === 'string') {
    where.name = value.trim();
  } else {
    throw new HttpError(400, 'Invalid lead owner');
  }

  const owner = await prisma.user.findFirst({ where });
  if (!owner) throw new HttpError(400, 'Lead owner not found');
  if (owner.role !== 'AGENT' && owner.id !== u.id) throw new HttpError(400, 'Leads can only be assigned to Agents');
  if (u.role === 'AGENT' && owner.id !== u.id) throw new HttpError(403, 'Agents can only own their leads');
  if (u.role === 'MANAGER' && owner.id !== u.id && owner.managerId !== u.id) {
    throw new HttpError(403, 'Managers can only assign leads to their team');
  }
  return owner.id;
}

export async function leadData(body, u, currentLead = null) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const d = {};
  const str = (k, max = 300) => {
    if (body[k] === undefined) return;
    if (typeof body[k] !== 'string') throw new HttpError(400, `${k} must be a string`);
    const value = body[k].trim();
    if (value.length > max) throw new HttpError(400, `${k} must be ${max} characters or fewer`);
    d[k] = value;
  };
  str('name', 120);
  str('project', 300);
  str('budget', 100);
  str('source', 80);
  if (body.phone !== undefined) {
    d.phone = normalizePhone(body.phone);
    const duplicate = await prisma.lead.findFirst({
      where: {
        id: currentLead ? { not: currentLead.id } : undefined,
        OR: [{ phone: d.phone }, { phone: { endsWith: d.phone } }],
      },
      select: { id: true },
    });
    if (duplicate) throw new HttpError(409, 'A lead with this phone number already exists');
  }
  if (body.notes !== undefined) {
    if (typeof body.notes !== 'string' || body.notes.length > 5000) {
      throw new HttpError(400, 'Notes must be 5000 characters or fewer');
    }
    d.notes = body.notes;
  }
  if (body.lostReason !== undefined) {
    if (typeof body.lostReason !== 'string' || body.lostReason.length > 1000) {
      throw new HttpError(400, 'Lost reason must be 1000 characters or fewer');
    }
    d.lostReason = body.lostReason.trim() || null;
  }
  if (body.stage !== undefined) {
    if (!STAGES.includes(body.stage)) throw new HttpError(400, 'Invalid stage');
    d.stage = body.stage;
  }
  const date = (value, label) => {
    if (value === null || value === '') return null;
    if (typeof value !== 'string') throw new HttpError(400, `${label} must be a date string`);
    const parsed = toDate(value);
    if (!parsed || Number.isNaN(parsed.getTime())) throw new HttpError(400, `Invalid ${label}`);
    return parsed;
  };
  if (body.next !== undefined) d.nextFollowUp = date(body.next, 'follow-up date');
  if (body.visit !== undefined) d.visitDate = date(body.visit, 'visit date');
  if (body.visited !== undefined) {
    if (typeof body.visited !== 'boolean') throw new HttpError(400, 'visited must be a boolean');
    d.visited = body.visited;
  }
  if (body.propertyId !== undefined) {
    if (body.propertyId === null || body.propertyId === '') {
      d.propertyId = null;
    } else {
      const propertyId = Number(body.propertyId);
      if (!Number.isSafeInteger(propertyId) || propertyId < 1 ||
          !(await prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } }))) {
        throw new HttpError(400, 'Invalid property');
      }
      d.propertyId = propertyId;
    }
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 20 ||
        body.tags.some((tag) => typeof tag !== 'string' || tag.trim().length > 50)) {
      throw new HttpError(400, 'Tags must be an array of up to 20 names, each 50 characters or fewer');
    }
    d.tagNames = [...new Set(body.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
  }
  if (body.owner !== undefined || body.ownerId !== undefined) {
    const value = body.ownerId !== undefined ? body.ownerId : body.owner;
    const ownerId = await resolveOwner(value, u);
    if (u.role === 'AGENT' && ownerId !== (currentLead?.ownerId ?? u.id)) {
      throw new HttpError(403, 'Agents cannot reassign leads');
    }
    d.ownerId = ownerId;
  }
  if (d.name === '') throw new HttpError(400, 'Name is required');
  return d;
}

export async function replaceLeadTags(tx, leadId, names) {
  const tags = await Promise.all(names.map((name) =>
    tx.tag.upsert({ where: { name }, create: { name }, update: {}, select: { id: true } }),
  ));
  await tx.leadTag.deleteMany({ where: { leadId } });
  if (tags.length) {
    await tx.leadTag.createMany({ data: tags.map(({ id }) => ({ leadId, tagId: id })) });
  }
}