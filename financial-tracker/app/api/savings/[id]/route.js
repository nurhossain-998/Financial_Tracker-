import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  targetAmount: z.coerce.number().positive().optional(),
  targetDate: z.coerce.date().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  contribution: z.coerce.number().positive().optional(),
});

export async function PUT(request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const data = schema.parse(await request.json());
    const goal = await prisma.savingsGoal.findFirst({ where: { id, userId: session.sub } });
    if (!goal) return json({ error: "Savings goal not found" }, 404);
    const item = await prisma.$transaction(async (tx) => {
      if (data.contribution) {
        await tx.savingsContribution.create({ data: { goalId: id, amount: data.contribution.toFixed(2) } });
      }
      return tx.savingsGoal.update({
        where: { id },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.targetAmount ? { targetAmount: data.targetAmount.toFixed(2) } : {}),
          ...(Object.prototype.hasOwnProperty.call(data, "targetDate") ? { targetDate: data.targetDate } : {}),
          ...(data.color ? { color: data.color } : {}),
        },
        include: { contributions: true },
      });
    });
    return json({ item: {
      ...item,
      targetAmount: item.targetAmount.toString(),
      contributions: item.contributions.map((entry) => ({ ...entry, amount: entry.amount.toString() })),
    } });
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid savings goal details" }, 400);
    return errorResponse(error);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const goal = await prisma.savingsGoal.findFirst({ where: { id, userId: session.sub } });
    if (!goal) return json({ error: "Savings goal not found" }, 404);
    await prisma.savingsGoal.delete({ where: { id } });
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
