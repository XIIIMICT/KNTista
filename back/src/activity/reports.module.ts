import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { EventsModule } from "./events.module";
import { ModulesModule } from "./modules.module";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";

@Module({
    imports: [DatabaseModule, EventsModule, ModulesModule],
    controllers: [ReportsController],
    providers: [ReportsService],
})
export class ReportsModule {}
