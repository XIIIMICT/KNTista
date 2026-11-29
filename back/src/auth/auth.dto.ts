import { ApiProperty } from "@nestjs/swagger";
import Joi from "joi";
import { JoiSchema } from "nestjs-joi";

export class SignUpDto {
    @ApiProperty({ example: "prof bureau@donntu.edu.ua" })
    @JoiSchema(
        Joi.string()
            .email({ tlds: { allow: false } })
            .max(255)
            .required(),
    )
    email!: string;

    @ApiProperty({ example: "at-least-12-characters" })
    @JoiSchema(Joi.string().min(12).max(128).required())
    password!: string;
}

export class SignInDto {
    @ApiProperty({ example: "prof bureau@donntu.edu.ua" })
    @JoiSchema(
        Joi.string()
            .email({ tlds: { allow: false } })
            .max(255)
            .required(),
    )
    email!: string;

    @ApiProperty()
    @JoiSchema(Joi.string().max(128).required())
    password!: string;
}
