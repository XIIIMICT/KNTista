import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { ModulesController } from "./modules.controller";
import { ModulesService } from "./modules.service";

@Module({
    imports: [DatabaseModule],
    controllers: [ModulesController],
    providers: [ModulesService],
    exports: [ModulesService],
})
export class ModulesModule {}
