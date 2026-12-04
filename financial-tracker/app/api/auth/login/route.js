import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export async function POST(request) {
  try {
    const data = schema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      return json({ error: "Invalid email or password" }, 401);
    }
    await createSession(user);
    return json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid login details" }, 400);
    return errorResponse(error);
  }
}
