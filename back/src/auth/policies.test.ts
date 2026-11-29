import { describe, expect, test } from "bun:test";

import { AdminPolicy } from "./policies";
import type { User } from "./user";

const user: User = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "staff@example.ru",
    emailVerified: true,
    role: "USER",
};

describe("AdminPolicy", () => {
    const policy = new AdminPolicy();

    test("only an administrator may mutate", () => {
        expect(policy.manage(user)).toBe(false);
        expect(policy.manage(null)).toBe(false);
        expect(policy.manage({ ...user, role: "ADMIN" })).toBe(true);
    });
});
