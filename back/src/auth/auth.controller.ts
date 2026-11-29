import { CurrentUser, Public, TokenService } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiProperty } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { SignInDto, SignUpDto } from "./auth.dto";
import { CredentialsService } from "./credentials.service";
import type { User } from "./user";

class AuthResponse {
    @ApiProperty()
    accessToken!: string;

    @ApiProperty()
    expiresIn!: number;
}

@Public()
@Controller("auth")
export class AuthController {
    constructor(
        private readonly credentials: CredentialsService,
        private readonly tokens: TokenService,
    ) {}

    @ApiOperation({ summary: "Register a user (first account is an administrator)" })
    @Post("sign-up")
    async signUp(@Body() body: SignUpDto) {
        const user = await this.credentials.register(body.email, body.password);
        return { id: user.id, email: user.email, role: user.role };
    }

    @ApiOperation({ summary: "Sign in and receive a bearer access token" })
    @Post("sign-in")
    @Throttle({ signIn: { limit: 5, ttl: 60_000 } })
    @ApiOkResponse({ type: AuthResponse })
    @HttpCode(200)
    async signIn(@Body() body: SignInDto) {
        const user = await this.credentials.verify(body.email, body.password);
        if (!user) throw new UnauthorizedException("Неверная почта или пароль");
        // Same answer for an unknown email and a wrong password.
        return this.tokens.issue(user.id, { method: "password" });
    }
}

@Controller("auth")
export class MeController {
    @ApiOperation({ summary: "Current user" })
    @Can.Anyone()
    @Get("me")
    me(@CurrentUser() user: User) {
        return { id: user.id, email: user.email, role: user.role };
    }
}
