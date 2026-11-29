import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

/**
 * Imported AFTER the authentication modules in AppModule: APP_GUARDs run in
 * module order, so `request.user` is already set and limits are per user when
 * signed in, per IP otherwise.
 */
@Module({
    imports: [
        ThrottlerModule.forRoot({
            throttlers: [
                { limit: 100, ttl: 60_000 },
                { name: "signIn", limit: 5, ttl: 60_000 },
            ],
            getTracker: (request: Record<string, unknown>) => {
                const user = request.user as { id?: string } | undefined;
                if (user?.id) return `user:${user.id}`;
                const ip =
                    (request.ip as string | undefined) ??
                    (request.socket as { remoteAddress?: string } | undefined)?.remoteAddress ??
                    "unknown";
                return `ip:${ip}`;
            },
        }),
    ],
    providers: [ThrottlerGuard, { provide: APP_GUARD, useExisting: ThrottlerGuard }],
})
export class ThrottlingModule {}
