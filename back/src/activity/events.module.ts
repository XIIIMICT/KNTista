import { Module } from "@nestjs/common";

import { DatabaseModule } from "../database.module";
import { EventTypesModule } from "./event-types.module";
import { EventsController } from "./events.controller";
import { EventsService } from "./events.service";
import { LocationsModule } from "./locations.module";
import { ModulesModule } from "./modules.module";
import { ResponsiblePersonsModule } from "./responsible-persons.module";

@Module({
    imports: [
        DatabaseModule,
        ModulesModule,
        EventTypesModule,
        LocationsModule,
        ResponsiblePersonsModule,
    ],
    controllers: [EventsController],
    providers: [EventsService],
    exports: [EventsService],
})
export class EventsModule {}
