import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  targetAmount: z.coerce.number().positive(),
  targetDate: z.coerce.date().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  contribution: z.coerce.number().positive().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const items = await prisma.savingsGoal.findMany({
      where: { userId: session.sub },
      include: { contributions: { orderBy: { date: "desc" } } },
      orderBy: { createdAt: "desc" },
    });
    return json({ items: items.map((item) => ({
      ...item,
      targetAmount: item.targetAmount.toString(),
      contributions: item.contributions.map((entry) => ({ ...entry, amount: entry.amount.toString() })),
    })) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const session = await requireSession();
    const data = schema.parse(await request.json());
    const item = await prisma.savingsGoal.create({
      data: {
        userId: session.sub,
        name: data.name,
        targetAmount: data.targetAmount.toFixed(2),
        targetDate: data.targetDate || null,
        color: data.color || "#155eef",
        ...(data.contribution ? { contributions: { create: { amount: data.contribution.toFixed(2) } } } : {}),
      },
      include: { contributions: true },
    });
    return json({ item: {
      ...item,
      targetAmount: item.targetAmount.toString(),
      contributions: item.contributions.map((entry) => ({ ...entry, amount: entry.amount.toString() })),
    } }, 201);
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid savings goal details" }, 400);
    return errorResponse(error);
  }
}
