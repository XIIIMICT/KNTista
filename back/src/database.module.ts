import { Global, Module } from "@nestjs/common";

import { PrismaService } from "./prisma.service";

/** One PrismaClient for the whole process: auth and business features share it. */
@Global()
@Module({
    providers: [PrismaService],
    exports: [PrismaService],
})
export class DatabaseModule {}
