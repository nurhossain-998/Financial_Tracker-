import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  categoryId: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  amount: z.coerce.number().positive(),
});

export async function GET(request) {
  try {
    const session = await requireSession();
    const month = new URL(request.url).searchParams.get("month");
    const items = await prisma.budget.findMany({
      where: { userId: session.sub, ...(month ? { month } : {}) },
      include: { category: true },
      orderBy: { month: "desc" },
    });
    return json({ items: items.map((item) => ({ ...item, amount: item.amount.toString() })) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const session = await requireSession();
    const data = schema.parse(await request.json());
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId: session.sub } });
    if (!category) return json({ error: "Invalid category" }, 400);
    const item = await prisma.budget.upsert({
      where: { userId_categoryId_month: { userId: session.sub, categoryId: data.categoryId, month: data.month } },
      update: { amount: data.amount.toFixed(2) },
      create: { userId: session.sub, categoryId: data.categoryId, month: data.month, amount: data.amount.toFixed(2) },
      include: { category: true },
    });
    return json({ item: { ...item, amount: item.amount.toString() } }, 201);
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid budget details" }, 400);
    return errorResponse(error);
  }
}
