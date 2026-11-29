import { Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma.service";
import type { User, UserRole } from "./user";

const normalize = (email: string): string => email.trim().normalize("NFC").toLowerCase();

const toUser = (row: {
    id: string;
    email: string;
    emailVerified: boolean;
    role: string;
    name: string | null;
}): User => ({
    id: row.id,
    email: row.email,
    emailVerified: row.emailVerified,
    role: row.role as UserRole,
    name: row.name,
});

/**
 * The only place that sees password hashes. Everything else receives a plain
 * User, so a hash can never leak into a response or a log.
 */
@Injectable()
export class UsersRepository {
    constructor(private readonly prisma: PrismaService) {}

    async create(email: string, passwordHash: string, name?: string): Promise<User> {
        const row = await this.prisma.user.create({
            data: { email: normalize(email), passwordHash, name: name ?? null },
        });
        return toUser(row);
    }

    async findById(id: string): Promise<User | null> {
        const row = await this.prisma.user.findUnique({ where: { id } });
        return row ? toUser(row) : null;
    }

    async findByEmail(email: string): Promise<User | null> {
        const row = await this.prisma.user.findUnique({ where: { email: normalize(email) } });
        return row ? toUser(row) : null;
    }

    /** For password sign-in only: never exposed to controllers. */
    async findCredentials(
        email: string,
    ): Promise<{ user: User; passwordHash: string | null } | null> {
        const row = await this.prisma.user.findUnique({ where: { email: normalize(email) } });
        return row ? { user: toUser(row), passwordHash: row.passwordHash } : null;
    }

    async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
        await this.prisma.user.update({ where: { id }, data: { passwordHash } });
    }
}
