import { Can } from "@nestjs/authorization";
import { Delete, Get, Param, Query } from "@nestjs/common";
import {
    ApiBadRequestResponse,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
} from "@nestjs/swagger";

import { AdminPolicy } from "../auth/policies";
import { BaseService } from "./base.service";
import { IdParamDto, NameQueryDto } from "./dto/base.dto";
import type {
    DeletedRowCountResponse,
    DeleteResultResponse,
    NamedEntityResponse,
    ReferenceEventStatsResponse,
} from "./dto/responses.dto";

export abstract class BaseController<T extends BaseService> {
    static SWAGGER_EXAMPLES = {
        validation_error: {
            message: ["id must be a UUID"],
            error: "Bad Request",
            statusCode: 400,
        },
        internal_server_error: {
            statusCode: 500,
            message: "Internal server error",
        },
        entity: {
            id: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            name: "Наименование",
        },
        entity_with_event_count: {
            id: "cfc3fab7-1d56-42d4-a489-8a553d81d66d",
            name: "Наименование",
            eventCount: 10,
        },
        deleteOne: {
            id: "5451e413-d13a-4175-bf4c-07270f1dc2ee",
            isDeleted: true,
            isMarkedAsDeleted: false,
        },
        deleteUnused: { deletedRowCount: 5 },
    };

    protected constructor(protected service: T) {}

    @ApiOperation({ summary: "Search active items by name" })
    @ApiOkResponse({ example: [BaseController.SWAGGER_EXAMPLES.entity] })
    @ApiInternalServerErrorResponse({
        example: BaseController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can.Anyone()
    @Get()
    search(@Query() { name }: NameQueryDto): Promise<NamedEntityResponse[]> {
        return this.service.search(name);
    }

    @ApiOperation({ summary: "Get all active items with event stats" })
    @ApiOkResponse({ example: [BaseController.SWAGGER_EXAMPLES.entity_with_event_count] })
    @ApiInternalServerErrorResponse({
        example: BaseController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can.Anyone()
    @Get("event-stats")
    findAll(): Promise<ReferenceEventStatsResponse[]> {
        return this.service.findAll();
    }

    // `unused` must be registered BEFORE `:id`: Express matches routes in
    // declaration order, otherwise the UUID validator rejects it (AUDIT N-01).
    @ApiOperation({ summary: "Delete all unused items" })
    @ApiOkResponse({ example: BaseController.SWAGGER_EXAMPLES.deleteUnused })
    @ApiInternalServerErrorResponse({
        example: BaseController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Delete("unused")
    deleteUnused(): Promise<DeletedRowCountResponse> {
        return this.service.deleteUnused();
    }

    @ApiOperation({ summary: "Delete the item" })
    @ApiOkResponse({ example: BaseController.SWAGGER_EXAMPLES.deleteOne })
    @ApiBadRequestResponse({ example: BaseController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: BaseController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Delete(":id")
    deleteOne(@Param() { id }: IdParamDto): Promise<DeleteResultResponse> {
        return this.service.deleteOne(id);
    }
}
