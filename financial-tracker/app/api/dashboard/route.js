import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireSession();
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const [transactions, monthTransactions, accounts, budgets, goals, categories] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: session.sub },
        include: { category: true },
        orderBy: { date: "desc" },
        take: 8,
      }),
      prisma.transaction.findMany({
        where: { userId: session.sub, date: { gte: start, lte: now } },
        include: { category: true },
      }),
      prisma.account.findMany({ where: { userId: session.sub }, orderBy: { createdAt: "asc" } }),
      prisma.budget.findMany({
        where: { userId: session.sub, month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}` },
        include: { category: true },
      }),
      prisma.savingsGoal.findMany({ where: { userId: session.sub }, include: { contributions: true } }),
      prisma.category.findMany({ where: { userId: session.sub } }),
    ]);
    const sum = (items, type) => items
      .filter((item) => item.type === type)
      .reduce((total, item) => total + Number(item.amount), 0);
    const income = sum(monthTransactions, "INCOME");
    const expenses = sum(monthTransactions, "EXPENSE");
    const expenseByCategory = {};
    monthTransactions.filter((item) => item.type === "EXPENSE").forEach((item) => {
      const name = item.category?.name || "Other Expenses";
      expenseByCategory[name] = (expenseByCategory[name] || 0) + Number(item.amount);
    });
    const budgetRows = budgets.map((budget) => {
      const spent = monthTransactions
        .filter((item) => item.type === "EXPENSE" && item.categoryId === budget.categoryId)
        .reduce((total, item) => total + Number(item.amount), 0);
      const limit = Number(budget.amount);
      return { id: budget.id, name: budget.category.name, spent, limit, percent: limit ? Math.round((spent / limit) * 100) : 0 };
    });
    const savingsRows = goals.map((goal) => {
      const current = goal.contributions.reduce((total, item) => total + Number(item.amount), 0);
      const target = Number(goal.targetAmount);
      return { id: goal.id, name: goal.name, current, target, percent: target ? Math.min(100, Math.round((current / target) * 100)) : 0, targetDate: goal.targetDate };
    });
    const accountBalance = accounts.reduce((total, account) => total + Number(account.balance), 0);
    return json({
      summary: {
        balance: accountBalance,
        income,
        expenses,
        savings: income - expenses,
      },
      recentTransactions: transactions.map((item) => ({ ...item, amount: item.amount.toString() })),
      expenseByCategory,
      budgets: budgetRows,
      savings: savingsRows,
      categories: categories.map((item) => ({ id: item.id, name: item.name, type: item.type })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
