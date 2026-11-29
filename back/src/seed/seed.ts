import { PasswordHasher } from "@nestjs/authentication";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../../generated/prisma/client";
import { eventTypesData, locationsData, modulesData, responsiblePersonsData } from "./seed-data";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function seed() {
    const shouldReset = process.env.SEED_FORCE === "true";
    const [moduleCount, eventTypeCount, responsibleCount, locationCount] =
        await prisma.$transaction([
            prisma.module.count(),
            prisma.eventType.count(),
            prisma.responsiblePerson.count(),
            prisma.location.count(),
        ]);

    const hasSeedData =
        moduleCount > 0 || eventTypeCount > 0 || responsibleCount > 0 || locationCount > 0;
    if (hasSeedData && !shouldReset) {
        return;
    }

    await prisma.$transaction(async (tx) => {
        await tx.event.deleteMany();
        await tx.module.deleteMany();
        await tx.eventType.deleteMany();
        await tx.responsiblePerson.deleteMany();
        await tx.location.deleteMany();

        await tx.module.createMany({ data: modulesData });
        await tx.eventType.createMany({ data: eventTypesData });
        await tx.responsiblePerson.createMany({ data: responsiblePersonsData });
        await tx.location.createMany({ data: locationsData });
    });

    // Idempotent admin account so a fresh deployment has someone who can
    // mutate reference data. Credentials come from env, never from source.
    const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.ru";
    const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe-123456";
    const hasher = new PasswordHasher({ logN: 10 }); // cheap: dev/CI seed only
    const passwordHash = await hasher.hash(password);
    await prisma.user.upsert({
        where: { email },
        create: { email, name: "Администратор", passwordHash, role: "ADMIN" },
        update: { role: "ADMIN" }, // never overwrite an existing password
    });
}

seed()
    .catch((error: unknown) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
