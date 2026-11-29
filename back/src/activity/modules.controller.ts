import { Can } from "@nestjs/authorization";
import { Body, Controller, Put } from "@nestjs/common";
import {
    ApiBadRequestResponse,
    ApiInternalServerErrorResponse,
    ApiOkResponse,
    ApiOperation,
} from "@nestjs/swagger";

import { AdminPolicy } from "../auth/policies";
import { BaseReferencesController } from "./base-references.controller";
import { ModulesUpdateNumbersBodyDto } from "./dto/modules.dto";
import type { ModuleRowResponse } from "./dto/responses.dto";
import { ModulesService } from "./modules.service";

@Controller("modules")
export class ModulesController extends BaseReferencesController<ModulesService> {
    constructor(protected service: ModulesService) {
        super(service);
    }

    @ApiOperation({ summary: "Change the order of the modules" })
    @ApiOkResponse({ example: ModulesController.SWAGGER_EXAMPLES.entity })
    @ApiBadRequestResponse({ example: ModulesController.SWAGGER_EXAMPLES.validation_error })
    @ApiInternalServerErrorResponse({
        example: ModulesController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Can(AdminPolicy, "manage")
    @Put()
    updateNumbers(@Body() { ids }: ModulesUpdateNumbersBodyDto): Promise<ModuleRowResponse[]> {
        return this.service.updateNumbers(ids);
    }
}
