import { Can } from "@nestjs/authorization";
import { Body, Param, Post, Put } from "@nestjs/common";
import {
    ApiBadRequestResponse,
    ApiCreatedResponse,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
} from "@nestjs/swagger";

import { AdminPolicy } from "../auth/policies";
import { BaseReferencesService } from "./base-references.service";
import { BaseController } from "./base.controller";
import { IdParamDto, NameBodyDto } from "./dto/base.dto";
import type {
    InsertResultResponse,
    ReferenceRowResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";

export abstract class BaseReferencesController<
    T extends BaseReferencesService,
> extends BaseController<T> {
    protected constructor(protected service: T) {
        super(service);
    }

    @ApiOperation({ summary: "Add new item" })
    @ApiCreatedResponse({
        example: { insertedOrRestored: BaseReferencesController.SWAGGER_EXAMPLES.entity },
    })
    @ApiInternalServerErrorResponse({
        example: BaseReferencesController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Post("new")
    insert(@Body() { name }: NameBodyDto): Promise<InsertResultResponse<ReferenceRowResponse>> {
        // Prisma errors are translated centrally by AllExceptionsFilter.
        return this.service.insert(name);
    }

    @ApiOperation({ summary: "Rename the item" })
    @ApiOkResponse({ example: { updated: BaseReferencesController.SWAGGER_EXAMPLES.entity } })
    @ApiBadRequestResponse({ example: BaseReferencesController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: BaseReferencesController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Put(":id")
    updateOne(
        @Param() { id }: IdParamDto,
        @Body() { name }: NameBodyDto,
    ): Promise<UpdateResultResponse<ReferenceRowResponse>> {
        return this.service.updateOne(id, name);
    }
}
