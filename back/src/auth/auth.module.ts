import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { AuthController, MeController } from "./auth.controller";
import { CredentialsService } from "./credentials.service";
import { JwtAuth } from "./jwt-auth.provider";
import { AdminPolicy } from "./policies";
import { UsersRepository } from "./users.repository";

@Module({
    imports: [DatabaseModule],
    controllers: [AuthController, MeController],
    providers: [UsersRepository, CredentialsService, JwtAuth, AdminPolicy],
    exports: [UsersRepository, AdminPolicy],
})
export class AuthModule {}
