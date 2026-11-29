import { Can } from "@nestjs/authorization";
import { Body, Controller, Delete, Get, Param, Post, Put, Query } from "@nestjs/common";
import {
    ApiBadRequestResponse,
    ApiCreatedResponse,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
} from "@nestjs/swagger";

import { AdminPolicy } from "../auth/policies";
import { BaseController } from "./base.controller";
import { IdParamDto } from "./dto/base.dto";
import {
    EventsCreateBodyDto,
    EventsDeleteBodyDto,
    EventsSearchQueryDto,
    EventsUpdateBodyDto,
} from "./dto/events.dto";
import type {
    DeletedRowCountResponse,
    EventResponse,
    EventWithRelationsResponse,
    InsertResultResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";
import { EventsService } from "./events.service";

@Controller("events")
export class EventsController {
    static SWAGGER_EXAMPLES = {
        ...BaseController.SWAGGER_EXAMPLES,
        entity: {
            id: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            moduleId: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            startDates: ["2025-01-23", "2025-02-01"],
            endDate: "2025-02-10",
            locationId: "1e610e3b-ceef-4d50-8027-9c97685d9bc5",
            name: "Some event",
            eventTypeId: "b686f4cc-6a76-43cc-a103-4d2aad71ce09",
            responsiblePersonId: "6e5c99e1-3b29-4f04-9fac-6d0aa7d1c446",
            participantsCount: 10,
            links: ["https://vk.com"],
        },
    };

    constructor(private service: EventsService) {}

    @ApiOperation({ summary: "Get all events by date interval" })
    @ApiOkResponse({ example: [EventsController.SWAGGER_EXAMPLES.entity_with_event_count] })
    @ApiInternalServerErrorResponse({
        example: EventsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can.Anyone()
    @Get()
    findAll(
        @Query() { startDate, endDate }: EventsSearchQueryDto,
    ): Promise<EventWithRelationsResponse[]> {
        return this.service.findAll(startDate, endDate);
    }

    @ApiOperation({ summary: "Add new item" })
    @ApiCreatedResponse({
        example: { insertedOrRestored: EventsController.SWAGGER_EXAMPLES.entity },
    })
    @ApiInternalServerErrorResponse({
        example: EventsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Post("new")
    insert(@Body() body: EventsCreateBodyDto): Promise<InsertResultResponse<EventResponse>> {
        return this.service.insert(body);
    }

    @ApiOperation({ summary: "Update the item" })
    @ApiOkResponse({ example: { updated: EventsController.SWAGGER_EXAMPLES.entity } })
    @ApiBadRequestResponse({ example: EventsController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: EventsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Put(":id")
    updateOne(
        @Param() { id }: IdParamDto,
        @Body() body: EventsUpdateBodyDto,
    ): Promise<UpdateResultResponse<EventResponse>> {
        return this.service.updateOne(id, body);
    }

    @ApiOperation({ summary: "Delete the items by ids" })
    @ApiOkResponse()
    @ApiBadRequestResponse({ example: EventsController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: EventsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Delete()
    deleteMany(@Body() { ids }: EventsDeleteBodyDto): Promise<DeletedRowCountResponse> {
        return this.service.deleteMany(ids);
    }
}
