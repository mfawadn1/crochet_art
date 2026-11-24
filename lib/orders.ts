import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/** YYMMDD in Pakistan time, so "today's" numbering resets at local midnight. */
function karachiDatePart(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}${get('month')}${get('day')}`;
}

/**
 * Creates an order with a sequential ID like CA-251125-004.
 * Uses the highest existing ID for today (not a count), so deleted orders
 * never cause duplicates; retries if two customers check out at once.
 */
export async function createOrderWithId(
  build: (id: string) => Prisma.OrderCreateInput,
): Promise<string> {
  const prefix = `CA-${karachiDatePart()}-`;

  for (let attempt = 0; attempt < 5; attempt++) {
    const todays = await prisma.order.findMany({
      where: { id: { startsWith: prefix } },
      select: { id: true },
    });
    const highest = todays.reduce((max, o) => {
      const n = parseInt(o.id.slice(prefix.length), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const id = `${prefix}${String(highest + 1 + attempt).padStart(3, '0')}`;

    try {
      await prisma.order.create({ data: build(id) });
      return id;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') continue;
      throw err;
    }
  }
  throw new Error('Could not generate a unique order ID');
}
