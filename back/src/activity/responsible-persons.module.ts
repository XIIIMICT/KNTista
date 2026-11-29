import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { ResponsiblePersonsController } from "./responsible-persons.controller";
import { ResponsiblePersonsService } from "./responsible-persons.service";

@Module({
    imports: [DatabaseModule],
    controllers: [ResponsiblePersonsController],
    providers: [ResponsiblePersonsService],
    exports: [ResponsiblePersonsService],
})
export class ResponsiblePersonsModule {}
