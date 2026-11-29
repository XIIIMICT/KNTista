import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { EventTypesController } from "./event-types.controller";
import { EventTypesService } from "./event-types.service";

@Module({
    imports: [DatabaseModule],
    controllers: [EventTypesController],
    providers: [EventTypesService],
    exports: [EventTypesService],
})
export class EventTypesModule {}
