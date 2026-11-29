import { Can } from "@nestjs/authorization";
import { Body, Controller, Get, Param, Post, Put, Query } from "@nestjs/common";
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
    LocationsCreateBodyDto,
    LocationsSearchQueryDto,
    LocationsUpdateBodyDto,
} from "./dto/locations.dto";
import type {
    InsertResultResponse,
    LocationEventStatsResponse,
    LocationResponse,
    LocationRowResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";
import { LocationsService } from "./locations.service";

@Controller("locations")
export class LocationsController extends BaseController<LocationsService> {
    static SWAGGER_EXAMPLES = {
        ...BaseController.SWAGGER_EXAMPLES,
        entity: {
            id: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            name: "Some name here",
            isOffline: true,
            address: "Some address here",
        },
        entity_with_event_count: {
            id: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            name: "Some name here",
            isOffline: true,
            address: "Some address here",
            eventCount: 10,
        },
    };

    constructor(protected service: LocationsService) {
        super(service);
    }

    @ApiOperation({ summary: "Search or get all active items" })
    @ApiOkResponse({ example: [LocationsController.SWAGGER_EXAMPLES.entity] })
    @ApiInternalServerErrorResponse({
        example: LocationsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can.Anyone()
    @Get()
    search(
        @Query() { name, isOffline, address }: LocationsSearchQueryDto,
    ): Promise<LocationResponse[]> {
        return this.service.search(name, isOffline, address);
    }

    @ApiOperation({ summary: "Get all active items" })
    @ApiOkResponse({ example: [LocationsController.SWAGGER_EXAMPLES.entity_with_event_count] })
    @ApiInternalServerErrorResponse({
        example: LocationsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can.Anyone()
    @Get("event-stats")
    findAll(): Promise<LocationEventStatsResponse[]> {
        return this.service.findAll();
    }

    @ApiOperation({ summary: "Add new item" })
    @ApiCreatedResponse({
        example: { insertedOrRestored: LocationsController.SWAGGER_EXAMPLES.entity },
    })
    @ApiInternalServerErrorResponse({
        example: LocationsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Post("new")
    insert(
        @Body() { name, isOffline, address }: LocationsCreateBodyDto,
    ): Promise<InsertResultResponse<LocationRowResponse>> {
        return this.service.insert(name, isOffline, address);
    }

    @ApiOperation({ summary: "Update the item" })
    @ApiOkResponse({ example: { updated: LocationsController.SWAGGER_EXAMPLES.entity } })
    @ApiBadRequestResponse({ example: LocationsController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: LocationsController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Put(":id")
    updateOne(
        @Param() { id }: IdParamDto,
        @Body() body: LocationsUpdateBodyDto,
    ): Promise<UpdateResultResponse<LocationRowResponse>> {
        return this.service.updateOne(id, body);
    }
}
