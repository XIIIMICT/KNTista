import { PasswordHasher } from "@nestjs/authentication";
import { ConflictException, Injectable } from "@nestjs/common";

import type { User } from "./user";
import { UsersRepository } from "./users.repository";

@Injectable()
export class CredentialsService {
    constructor(
        private readonly users: UsersRepository,
        private readonly passwordHasher: PasswordHasher,
    ) {}

    async register(email: string, password: string): Promise<User> {
        if (await this.users.findByEmail(email)) {
            throw new ConflictException("Пользователь с такой почтой уже существует");
        }
        return this.users.create(email, await this.passwordHasher.hash(password));
    }

    /** The user, or null. Unknown emails take as long as wrong passwords. */
    async verify(email: string, password: string): Promise<User | null> {
        const found = await this.users.findCredentials(email);
        const valid = await this.passwordHasher.verify(password, found?.passwordHash);
        if (!valid || !found) return null;
        if (found.passwordHash && this.passwordHasher.needsRehash(found.passwordHash)) {
            await this.users.updatePasswordHash(
                found.user.id,
                await this.passwordHasher.hash(password),
            );
        }
        return found.user;
    }
}
