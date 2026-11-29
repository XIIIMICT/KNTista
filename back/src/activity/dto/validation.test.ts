import { describe, expect, test } from "bun:test";

import { JoiPipe } from "nestjs-joi";

import { EventsCreateBodyDto } from "./events.dto";
import { LocationsUpdateBodyDto } from "./locations.dto";
import { ReportsYearAndMonthParamDto } from "./reports.dto";

const pipe = new JoiPipe(EventsCreateBodyDto, {
    defaultValidationOptions: { abortEarly: false, allowUnknown: false },
});

const valid = {
    module: { id: "5c041dcb-be0c-456b-90d7-3ffcbf8790d0" },
    startDates: ["2026-01-01"],
    location: { id: "1e610e3b-ceef-4d50-8027-9c97685d9bc5" },
    name: "Событие",
    eventType: { name: "Лекция" },
    responsiblePerson: { name: "Иванова" },
    participantsCount: 10,
    links: ["https://example.com"],
};

function transform(payload: unknown, metatype = EventsCreateBodyDto) {
    return pipe.transform(payload, { type: "body", metatype });
}

describe("DTO Joi schemas", () => {
    test("valid event payload is converted to Date objects", () => {
        const result = transform(valid) as EventsCreateBodyDto;
        expect(result.startDates[0]).toBeInstanceOf(Date);
        expect(result.participantsCount).toBe(10);
    });

    test("fractional participantsCount is rejected (SmallInt column)", () => {
        expect(() => transform({ ...valid, participantsCount: 1.5 })).toThrow();
        expect(transform({ ...valid, participantsCount: -1 })).toBeDefined();
        expect(() => transform({ ...valid, participantsCount: 32768 })).toThrow();
    });

    test("unknown fields are rejected when the pipe is configured strictly", () => {
        expect(() => transform({ ...valid, isAdmin: true })).toThrow();
    });

    test("module must provide either id or name", () => {
        expect(() => transform({ ...valid, module: {} })).toThrow();
    });

    test("optional location name is genuinely optional in the TS type and schema", () => {
        const locationPipe = new JoiPipe(LocationsUpdateBodyDto, {
            defaultValidationOptions: { abortEarly: false, allowUnknown: false },
        });
        const result = locationPipe.transform(
            { isOffline: true },
            {
                type: "body",
                metatype: LocationsUpdateBodyDto,
            },
        ) as LocationsUpdateBodyDto;
        expect(result.name).toBeUndefined();
        expect(result.isOffline).toBe(true);
    });

    test("report month is constrained to 1..12", () => {
        const paramsPipe = new JoiPipe(ReportsYearAndMonthParamDto);
        const ok = paramsPipe.transform(
            { year: "2026", month: "2" },
            {
                type: "param",
                metatype: ReportsYearAndMonthParamDto,
            },
        ) as ReportsYearAndMonthParamDto;
        expect(ok).toEqual({ year: 2026, month: 2 });
        expect(() =>
            paramsPipe.transform(
                { year: "2026", month: "13" },
                {
                    type: "param",
                    metatype: ReportsYearAndMonthParamDto,
                },
            ),
        ).toThrow();
    });
});
