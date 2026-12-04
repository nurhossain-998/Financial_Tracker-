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
  recurring: z.boolean().optional().default(false),
});

export async function GET(request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") || 20)));
    const type = searchParams.get("type");
    const search = searchParams.get("search");
    const where = {
      userId: session.sub,
      ...(type && type !== "ALL" ? { type } : {}),
      ...(search ? { OR: [{ description: { contains: search, mode: "insensitive" } }, { notes: { contains: search, mode: "insensitive" } }] } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { category: true, account: true },
        orderBy: { date: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.transaction.count({ where }),
    ]);
    return json({
      items: items.map((item) => ({ ...item, amount: item.amount.toString() })),
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    const session = await requireSession();
    const data = schema.parse(await request.json());
    const item = await prisma.$transaction(async (tx) => {
      if (data.categoryId) {
        const category = await tx.category.findFirst({ where: { id: data.categoryId, userId: session.sub } });
        if (!category) throw Object.assign(new Error("Invalid category"), { status: 400 });
      }
      if (data.accountId) {
        const account = await tx.account.findFirst({ where: { id: data.accountId, userId: session.sub } });
        if (!account) throw Object.assign(new Error("Invalid account"), { status: 400 });
      }
      return tx.transaction.create({
        data: {
          userId: session.sub,
          type: data.type,
          amount: data.amount.toFixed(2),
          categoryId: data.categoryId || null,
          accountId: data.accountId || null,
          paymentMethod: data.paymentMethod,
          description: data.description,
          notes: data.notes,
          date: data.date,
          recurring: data.recurring,
        },
        include: { category: true, account: true },
      });
    });
    return json({ item: { ...item, amount: item.amount.toString() } }, 201);
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid transaction details", issues: error.issues }, 400);
    return errorResponse(error);
  }
}
