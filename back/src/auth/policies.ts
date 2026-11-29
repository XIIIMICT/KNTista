import { Policy } from "@nestjs/authorization";

import type { User } from "./user";

/**
 * Mutating reference data and reports is an administrative action. Read
 * routes use @Can.Anyone(); routes without either decorator are denied by
 * AuthorizationModule.
 */
@Policy()
export class AdminPolicy {
    manage(user: User | null): boolean {
        return user?.role === "ADMIN";
    }
}
