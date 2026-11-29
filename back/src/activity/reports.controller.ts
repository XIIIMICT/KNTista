import { Can } from "@nestjs/authorization";
import { Controller, Get, Header, Param, StreamableFile } from "@nestjs/common";
import { ApiInternalServerErrorResponse, ApiOkResponse, ApiOperation } from "@nestjs/swagger";

import { BaseController } from "./base.controller";
import { ReportsYearAndMonthParamDto } from "./dto/reports.dto";
import { getCapitalizedMonthName } from "./event-date.utils";
import { ReportsService } from "./reports.service";

@Can.Anyone()
@Controller("reports")
export class ReportsController {
    constructor(private readonly service: ReportsService) {}

    @ApiOperation({ summary: "Generate the monthly report as a .docx file" })
    @ApiOkResponse()
    @ApiInternalServerErrorResponse({
        example: BaseController.SWAGGER_EXAMPLES.internal_server_error,
    })
    @Get(":year/:month")
    @Header(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    async getReportForMonth(
        @Param() { year, month }: ReportsYearAndMonthParamDto,
    ): Promise<StreamableFile> {
        const file = await this.service.genReport(year, month);
        const filename = `${getCapitalizedMonthName(month)} ${year}.docx`;

        return new StreamableFile(file, {
            disposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        });
    }
}
