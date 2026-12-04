const { PrismaClient, TransactionType } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Demo123!", 12);
  const user = await prisma.user.upsert({
    where: { email: "demo@finance.local" },
    update: {},
    create: {
      name: "Demo User",
      email: "demo@finance.local",
      passwordHash,
      currency: "BDT",
    },
  });

  const account = await prisma.account.upsert({
    where: { id: "demo-primary-account" },
    update: {},
    create: {
      id: "demo-primary-account",
      userId: user.id,
      name: "Primary Account",
      type: "Bank",
      balance: "0",
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id },
  });

  const categories = [
    ["Salary", TransactionType.INCOME],
    ["Business", TransactionType.INCOME],
    ["Freelancing", TransactionType.INCOME],
    ["Food & Dining", TransactionType.EXPENSE],
    ["Transportation", TransactionType.EXPENSE],
    ["Housing & Rent", TransactionType.EXPENSE],
    ["Utilities", TransactionType.EXPENSE],
  ];

  for (const [name, type] of categories) {
    await prisma.category.upsert({
      where: { userId_name_type: { userId: user.id, name, type } },
      update: {},
      create: { userId: user.id, name, type },
    });
  }

  console.log("Seeded demo account:", user.email);
  console.log("Account ID:", account.id);
  console.log("Demo password: Demo123!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
