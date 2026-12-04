import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { errorResponse, json } from "@/lib/api";

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return json({ user: null }, 200);
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { id: true, name: true, email: true, role: true, currency: true, dateFormat: true, theme: true },
    });
    return json({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
