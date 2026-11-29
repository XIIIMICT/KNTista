import { AuthenticationModule } from "@nestjs/authentication";
import { AuthorizationModule } from "@nestjs/authorization";
import { MiddlewareConsumer, Module, NestModule, RequestMethod } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { JoiPipeModule } from "nestjs-joi";

import { EventTypesModule } from "./activity/event-types.module";
import { EventsModule } from "./activity/events.module";
import { LocationsModule } from "./activity/locations.module";
import { ModulesModule } from "./activity/modules.module";
import { ReportsModule } from "./activity/reports.module";
import { ResponsiblePersonsModule } from "./activity/responsible-persons.module";
import { AllExceptionsFilter } from "./all-exceptions.filter";
import appConfig, { isAuthEnabled } from "./app.config";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database.module";
import { HealthController } from "./health.controller";
import { RequestIdMiddleware } from "./request-id.middleware";
import { ThrottlingModule } from "./throttling.module";

const authEnabled = isAuthEnabled();

@Module({
    imports: [
        ConfigModule.forRoot({
            load: [appConfig],
            isGlobal: true,
            envFilePath: ["../.env"],
            expandVariables: true,
        }),
        JoiPipeModule.forRoot({
            pipeOpts: { defaultValidationOptions: { abortEarly: false, allowUnknown: false } },
        }),
        DatabaseModule,
        ...(authEnabled
            ? [
                  // Order matters: authentication guard must set request.user
                  // before the authorization guard reads it.
                  AuthenticationModule.forRootAsync({
                      inject: [ConfigService],
                      useFactory: (config: ConfigService) => ({
                          accessToken: {
                              key: config.getOrThrow<string>("app.jwtSecret"),
                              issuer: "kntista",
                              audience: "kntista-web",
                              ttl: "15m",
                          },
                          refreshToken: false,
                      }),
                  }),
                  AuthorizationModule.forRoot(),
                  // Skipped with auth so CredentialsService never lacks
                  // PasswordHasher/TokenService in the hermetic CI stand.
                  AuthModule,
              ]
            : []),
        ThrottlingModule,
        ModulesModule,
        ResponsiblePersonsModule,
        EventTypesModule,
        LocationsModule,
        EventsModule,
        ReportsModule,
    ],
    controllers: [HealthController],
    providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        consumer
            .apply(RequestIdMiddleware)
            .forRoutes({ path: "{*path}", method: RequestMethod.ALL });
    }
}
