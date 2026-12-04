import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  amount: z.coerce.number().positive(),
});

export async function PUT(request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const data = schema.parse(await request.json());
    const existing = await prisma.budget.findFirst({ where: { id, userId: session.sub } });
    if (!existing) return json({ error: "Budget not found" }, 404);
    const item = await prisma.budget.update({ where: { id }, data: { amount: data.amount.toFixed(2) }, include: { category: true } });
    return json({ item: { ...item, amount: item.amount.toString() } });
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid budget amount" }, 400);
    return errorResponse(error);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const existing = await prisma.budget.findFirst({ where: { id, userId: session.sub } });
    if (!existing) return json({ error: "Budget not found" }, 404);
    await prisma.budget.delete({ where: { id } });
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
