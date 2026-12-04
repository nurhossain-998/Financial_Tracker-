import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currency: z.enum(["BDT", "USD", "EUR", "GBP", "INR"]).optional(),
  dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),
  theme: z.enum(["light", "dark"]).optional(),
  emailNotifications: z.boolean().optional(),
  budgetAlerts: z.boolean().optional(),
  lowBalanceAlerts: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const user = await prisma.user.findUnique({ where: { id: session.sub }, include: { settings: true } });
    if (!user) return json({ error: "User not found" }, 404);
    return json({ settings: {
      name: user.name,
      email: user.email,
      currency: user.currency,
      dateFormat: user.dateFormat,
      theme: user.theme,
      emailNotifications: user.settings?.emailNotifications ?? true,
      budgetAlerts: user.settings?.budgetAlerts ?? true,
      lowBalanceAlerts: user.settings?.lowBalanceAlerts ?? true,
    } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request) {
  try {
    const session = await requireSession();
    const data = schema.parse(await request.json());
    const passwordHash = data.password ? await bcrypt.hash(data.password, 12) : undefined;
    const user = await prisma.user.update({
      where: { id: session.sub },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.currency ? { currency: data.currency } : {}),
        ...(data.dateFormat ? { dateFormat: data.dateFormat } : {}),
        ...(data.theme ? { theme: data.theme } : {}),
        ...(passwordHash ? { passwordHash } : {}),
        settings: {
          upsert: {
            create: {
              currency: data.currency || "BDT",
              dateFormat: data.dateFormat || "DD/MM/YYYY",
              theme: data.theme || "light",
              emailNotifications: data.emailNotifications ?? true,
              budgetAlerts: data.budgetAlerts ?? true,
              lowBalanceAlerts: data.lowBalanceAlerts ?? true,
            },
            update: {
              ...(data.currency ? { currency: data.currency } : {}),
              ...(data.dateFormat ? { dateFormat: data.dateFormat } : {}),
              ...(data.theme ? { theme: data.theme } : {}),
              ...(typeof data.emailNotifications === "boolean" ? { emailNotifications: data.emailNotifications } : {}),
              ...(typeof data.budgetAlerts === "boolean" ? { budgetAlerts: data.budgetAlerts } : {}),
              ...(typeof data.lowBalanceAlerts === "boolean" ? { lowBalanceAlerts: data.lowBalanceAlerts } : {}),
            },
          },
        },
      },
    });
    return json({ ok: true, name: user.name });
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid settings" }, 400);
    return errorResponse(error);
  }
}
