import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from "@nestjs/authentication";
import { Injectable } from "@nestjs/common";

import type { User } from "./user";
import { UsersRepository } from "./users.repository";

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
    constructor(
        private readonly users: UsersRepository,
        registry: AuthenticationRegistry,
    ) {
        super({ realm: "kntista" });
        registry.registerProvider(this);
    }

    /** Reload the user on every request: role changes and deletion apply at once. */
    validate({ sub }: JwtClaims): Promise<User | null> | null {
        return sub ? this.users.findById(sub) : null;
    }
}
