import pkg from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new pkg.PrismaClient();

const email = String(process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD || '';
if (!email || password.length < 12 || new TextEncoder().encode(password).length > 72) {
  throw new Error('Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD between 12 and 72 characters');
}

await prisma.user.upsert({
  where: { email },
  update: {},
  create: { name: 'Admin', email, passwordHash: await bcrypt.hash(password, 10), role: 'ADMIN' },
});
if ((await prisma.property.count()) === 0) {
  await prisma.property.createMany({ data: [
    { name: 'Prime Heights, Indirapuram', type: '2 & 3 BHK flats', priceRange: '₹55 L – ₹95 L', units: 120 },
    { name: 'Casa Greens, Noida Ext.', type: 'Plots & 2 BHK', priceRange: '₹40 L – ₹70 L', units: 80 },
  ] });
}
console.log('Seeded. Admin login:', email);
await prisma.$disconnect();
