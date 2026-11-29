export type UserRole = "USER" | "ADMIN";

/** The only user shape the rest of the application sees. No password hash. */
export interface User {
    id: string;
    email: string;
    emailVerified: boolean;
    role: UserRole;
    name?: string | null;
}

declare module "@nestjs/authentication" {
    interface AuthenticationTypes {
        user: User;
        // Bearer-only API: no refresh-token store is needed.
        refreshTokens: false;
    }
}
