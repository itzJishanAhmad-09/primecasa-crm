export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, requireUser, requireAdmin, requireManager, hashPassword, HttpError, readJson } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { findUsersByPhone } from '@/lib/phone-otp';

export const GET = handle(async () => {
  const user = await requireUser();
  const where = user.role === 'ADMIN'
    ? { active: true }
    : user.role === 'MANAGER'
      ? { active: true, OR: [{ id: user.id }, { managerId: user.id }] }
      : { id: user.id, active: true };
  const users = await prisma.user.findMany({
    where,
    select: { id: true, name: true, role: true, managerId: true },
    orderBy: { name: 'asc' },
  });
  return Response.json(users);
});
export const POST = handle(async (req) => {
  const creator = await requireManager();
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const phone = normalizePhone(body.phone);
  const role = body.role || 'AGENT';
  const roles = creator.role === 'ADMIN' ? ['ADMIN', 'MANAGER', 'AGENT'] : ['AGENT'];
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordBytes = new TextEncoder().encode(password).length;
  if (!name || name.length > 120 || !emailPattern.test(email) || email.length > 254 || !phone ||
      password.length < 8 || passwordBytes > 72 || !roles.includes(role)) {
    throw new HttpError(400, 'Provide a valid name, email, phone number, password and role');
  }
  if ((await findUsersByPhone(phone)).length) throw new HttpError(409, 'Phone number already in use');
  const managerId = creator.role === 'MANAGER' ? creator.id : body.managerId;
  let assignedManagerId = null;
  if (role === 'AGENT' && managerId !== undefined && managerId !== null && managerId !== '') {
    assignedManagerId = Number(managerId);
    if (!Number.isSafeInteger(assignedManagerId) || assignedManagerId < 1) {
      throw new HttpError(400, 'Invalid manager');
    }
    const manager = await prisma.user.findFirst({
      where: { id: assignedManagerId, role: 'MANAGER', active: true },
      select: { id: true },
    });
    if (!manager) throw new HttpError(400, 'Invalid manager');
  }
  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        phone,
        role,
        managerId: role === 'AGENT' ? assignedManagerId : null,
      },
    });
    return Response.json(
      { id: user.id, name: user.name, role: user.role, managerId: user.managerId },
      { status: 201 },
    );
  } catch (error) {
    if (error && error.code === 'P2002') throw new HttpError(409, 'Email already in use');
    throw error;
  }
});

