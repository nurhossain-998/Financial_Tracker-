import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireSession();
    const items = await prisma.category.findMany({ where: { userId: session.sub }, orderBy: { name: "asc" } });
    return json({ items });
  } catch (error) {
    return errorResponse(error);
  }
}

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["INCOME", "EXPENSE"]),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().max(30).optional(),
});

export async function POST(request) {
  try {
    const session = await requireSession();
    const data = schema.parse(await request.json());
    const item = await prisma.category.create({ data: { ...data, userId: session.sub } });
    return json({ item }, 201);
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid category details" }, 400);
    return errorResponse(error);
  }
}
