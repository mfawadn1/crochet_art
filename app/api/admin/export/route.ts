import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  // Stop spreadsheet apps from treating customer text as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Downloads all orders as a CSV file that opens in Excel / Google Sheets. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const orders = await prisma.order.findMany({
    orderBy: { dateSubmitted: 'desc' },
    include: { items: { include: { product: { select: { title: true } } } }, user: { select: { email: true } } },
  });

  const header = [
    'Order ID', 'Date', 'Type', 'Status', 'Payment', 'Total (Rs)', 'Name', 'Phone', 'City', 'Address',
    'Account Email', 'Items / Project', 'Description / Notes', 'Colors', 'Size', 'Budget', 'Needed By', 'Admin Notes',
  ];

  const rows = orders.map((o) => [
    o.id,
    o.dateSubmitted.toISOString().slice(0, 10),
    o.orderType,
    o.status,
    o.paymentStatus,
    o.totalAmount ?? '',
    o.name,
    o.phone,
    o.city,
    o.address,
    o.user?.email,
    o.orderType === 'Standard'
      ? o.items.map((i) => `${i.quantity}x ${i.product.title}`).join('; ')
      : o.projectType,
    o.description,
    o.colors,
    o.size,
    o.budget,
    o.neededBy,
    o.adminNotes,
  ]);

  // BOM so Excel reads Urdu / special characters correctly.
  const csv = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const date = new Date().toISOString().slice(0, 10);

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="orders-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
