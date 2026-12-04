import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z.coerce.number().positive(),
  categoryId: z.string().optional().nullable(),
  accountId: z.string().optional().nullable(),
  paymentMethod: z.string().trim().min(1).max(40),
  description: z.string().trim().min(1).max(160),
  notes: z.string().max(2000).optional().default(""),
  date: z.coerce.date(),
  recurring: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const item = await prisma.transaction.findFirst({ where: { id, userId: session.sub }, include: { category: true, account: true } });
    if (!item) return json({ error: "Transaction not found" }, 404);
    return json({ item: { ...item, amount: item.amount.toString() } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const data = schema.parse(await request.json());
    const existing = await prisma.transaction.findFirst({ where: { id, userId: session.sub } });
    if (!existing) return json({ error: "Transaction not found" }, 404);
    const item = await prisma.transaction.update({
      where: { id },
      data: {
        type: data.type,
        amount: data.amount.toFixed(2),
        categoryId: data.categoryId || null,
        accountId: data.accountId || null,
        paymentMethod: data.paymentMethod,
        description: data.description,
        notes: data.notes,
        date: data.date,
        ...(typeof data.recurring === "boolean" ? { recurring: data.recurring } : {}),
      },
      include: { category: true, account: true },
    });
    return json({ item: { ...item, amount: item.amount.toString() } });
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid transaction details" }, 400);
    return errorResponse(error);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const existing = await prisma.transaction.findFirst({ where: { id, userId: session.sub } });
    if (!existing) return json({ error: "Transaction not found" }, 404);
    await prisma.transaction.delete({ where: { id } });
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
