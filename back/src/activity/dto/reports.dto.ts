import { ApiProperty } from "@nestjs/swagger";
import Joi from "joi";
import { JoiSchema } from "nestjs-joi";

export class ReportsYearAndMonthParamDto {
    @ApiProperty({ example: 2025 })
    @JoiSchema(Joi.number().integer().min(2000).max(new Date().getFullYear()).required())
    year!: number;

    @ApiProperty({ example: 5 })
    @JoiSchema(Joi.number().integer().min(1).max(12).required())
    month!: number;
}
