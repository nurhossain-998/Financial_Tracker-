import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

export async function GET(request) {
  try {
    const session = await requireSession();
    const month = new URL(request.url).searchParams.get("month") || new Date().toISOString().slice(0, 7);
    const [year, monthNumber] = month.split("-").map(Number);
    const start = new Date(year, monthNumber - 1, 1);
    const end = new Date(year, monthNumber, 1);
    const items = await prisma.transaction.findMany({
      where: { userId: session.sub, date: { gte: start, lt: end } },
      include: { category: true },
      orderBy: { date: "asc" },
    });
    const income = items.filter((item) => item.type === "INCOME").reduce((total, item) => total + Number(item.amount), 0);
    const expenses = items.filter((item) => item.type === "EXPENSE").reduce((total, item) => total + Number(item.amount), 0);
    return json({ month, income, expenses, net: income - expenses, items: items.map((item) => ({ ...item, amount: item.amount.toString() })) });
  } catch (error) {
    return errorResponse(error);
  }
}
