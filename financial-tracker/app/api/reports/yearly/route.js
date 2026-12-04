import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

export async function GET(request) {
  try {
    const session = await requireSession();
    const year = Number(new URL(request.url).searchParams.get("year") || new Date().getFullYear());
    const items = await prisma.transaction.findMany({
      where: { userId: session.sub, date: { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) } },
      orderBy: { date: "asc" },
    });
    const income = items.filter((item) => item.type === "INCOME").reduce((total, item) => total + Number(item.amount), 0);
    const expenses = items.filter((item) => item.type === "EXPENSE").reduce((total, item) => total + Number(item.amount), 0);
    return json({ year, income, expenses, net: income - expenses });
  } catch (error) {
    return errorResponse(error);
  }
}
