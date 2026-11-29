// GENERATED FILE - do not edit.
// Source: live app.openapi() exported by back/src/openapi-export.ts
// Regenerate with: bun run --cwd front gen:openapi
/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface SignUpDto {
    /** @example "prof bureau@donntu.edu.ua" */
    email: string;
    /** @example "at-least-12-characters" */
    password: string;
}

export interface SignInDto {
    /** @example "prof bureau@donntu.edu.ua" */
    email: string;
    password: string;
}

export interface AuthResponse {
    accessToken: string;
    expiresIn: number;
}

export interface ModulesUpdateNumbersBodyDto {
    /** @example ["f5050daa-2e61-4f4f-adda-28cea31608ce","5c041dcb-be0c-456b-90d7-3ffcbf8790d0"] */
    ids: string[];
}

export interface NameBodyDto {
    /** @example "Наименование" */
    name: string;
}

export interface LocationsCreateBodyDto {
    /** @example "1 корпус ДонНТУ" */
    name: string;
    isOffline: boolean;
    /** @example "г. Донецк, ул. Артёма, 58" */
    address?: string | null;
}

export interface LocationsUpdateBodyDto {
    /** @example "1 корпус ДонНТУ" */
    name?: string;
    isOffline?: boolean;
    /** @example "г. Донецк, ул. Артёма, 58" */
    address?: string | null;
}

export interface IdOrNameDto {
    /** @example "5c041dcb-be0c-456b-90d7-3ffcbf8790d0" */
    id?: string;
    /** @example "Наименование" */
    name?: string;
}

export interface LocationsSearchOrCreateFromEventDto {
    /** @example "f5050daa-2e61-4f4f-adda-28cea31608ce" */
    id?: string;
    data?: LocationsCreateBodyDto;
}

export interface EventsCreateBodyDto {
    module: IdOrNameDto;
    /** @example ["2025-01-01"] */
    startDates: string[];
    /**
     * @format date-time
     * @example "2025-01-10"
     */
    endDate?: string;
    location: LocationsSearchOrCreateFromEventDto;
    /**
     * @maxLength 255
     * @example "Наименование"
     */
    name: string;
    eventType: IdOrNameDto;
    responsiblePerson: IdOrNameDto;
    /**
     * -1 = все желающие вуза; 0 = все желающие факультета; 1..32767 = точное число
     * @min -1
     * @max 32767
     * @example 10
     */
    participantsCount: number;
    /** @example ["https://habr.com/ru/articles/870470/","https://vk.com/wall-67577440_6457"] */
    links: string[];
}

export interface EventsUpdateBodyDto {
    module?: IdOrNameDto;
    /** @example ["2025-01-01"] */
    startDates?: string[];
    /**
     * @format date-time
     * @example "2025-01-10"
     */
    endDate?: string;
    location?: LocationsSearchOrCreateFromEventDto;
    /** @example "Наименование" */
    name?: string;
    eventType?: IdOrNameDto;
    responsiblePerson?: IdOrNameDto;
    /**
     * -1 = все желающие вуза; 0 = все желающие факультета; 1..32767 = точное число
     * @min -1
     * @max 32767
     * @example 10
     */
    participantsCount?: number;
    /** @example ["https://habr.com/ru/articles/870470/","https://vk.com/wall-67577440_6457"] */
    links?: string[];
}

export interface EventsDeleteBodyDto {
    /** @example ["5c041dcb-be0c-456b-90d7-3ffcbf8790d0","f5050daa-2e61-4f4f-adda-28cea31608ce"] */
    ids: string[];
}
