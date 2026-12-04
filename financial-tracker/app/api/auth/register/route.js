import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email(),
  password: z.string().min(8).max(128),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const data = schema.parse(body);
    const email = data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return json({ error: "An account with this email already exists" }, 409);

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email,
        passwordHash,
        settings: { create: {} },
      },
    });
    await createSession(user);
    return json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, 201);
  } catch (error) {
    if (error?.issues) return json({ error: "Invalid registration details", issues: error.issues }, 400);
    return errorResponse(error);
  }
}
