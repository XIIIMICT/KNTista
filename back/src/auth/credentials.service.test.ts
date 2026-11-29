import { describe, expect, mock, test } from "bun:test";

import { PasswordHasher } from "@nestjs/authentication";
import { ConflictException } from "@nestjs/common";

import { CredentialsService } from "./credentials.service";
import type { User } from "./user";

const user: User = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "admin@example.ru",
    emailVerified: false,
    role: "ADMIN",
};

describe("CredentialsService", () => {
    const hasher = new PasswordHasher({ logN: 10 });
    const repository = {
        findByEmail: mock(async () => null as User | null),
        findCredentials: mock(async () => null as { user: User; passwordHash: string } | null),
        create: mock(async () => user),
        updatePasswordHash: mock(async () => {}),
    };
    const service = new CredentialsService(repository as never, hasher);

    test("register rejects an existing email with 409", async () => {
        repository.findByEmail.mockImplementationOnce(async () => user);
        await expect(service.register(user.email, "a-very-long-password")).rejects.toBeInstanceOf(
            ConflictException,
        );
    });

    test("wrong password and unknown email produce the same null", async () => {
        const hash = await hasher.hash("correct-password");
        repository.findCredentials.mockImplementationOnce(async () => ({
            user,
            passwordHash: hash,
        }));
        expect(await service.verify(user.email, "wrong-password")).toBeNull();
        repository.findCredentials.mockImplementationOnce(async () => null);
        expect(await service.verify("nobody@example.ru", "wrong-password")).toBeNull();
    });

    test("valid password returns the user without a hash", async () => {
        const hash = await hasher.hash("correct-password");
        repository.findCredentials.mockImplementationOnce(async () => ({
            user,
            passwordHash: hash,
        }));
        const result = await service.verify(user.email, "correct-password");
        expect(result).toEqual(user);
        expect(result).not.toHaveProperty("passwordHash");
    });
});
