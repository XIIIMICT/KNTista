import { describe, expect, mock, test } from "bun:test";
import { fileURLToPath } from "node:url";

import PizZip from "pizzip";

import { EventsService } from "./events.service";
import { ModulesService } from "./modules.service";
import { ReportsService } from "./reports.service";

const templatePath = fileURLToPath(new URL("./assets/report-template.docx", import.meta.url));

function makeEvent(moduleId: string, name: string) {
    return {
        moduleId,
        startDates: [new Date(2026, 1, 10)],
        endDate: new Date(2026, 1, 12),
        name,
        location: { name: "Зал", address: "ул. Артёма, 58", isOffline: true },
        eventType: { name: "Лекция" },
        responsiblePerson: { name: "Иванова" },
        participantsCount: -1,
        links: ["https://example.com"],
    };
}

function setup(initialEvents: Record<string, unknown>[]) {
    let events = initialEvents;
    const calls: [Date, Date][] = [];
    const findAll = mock((start: Date, end: Date) => {
        calls.push([start, end]);
        return Promise.resolve(events);
    });
    const modules = [
        { id: "module-1", name: "Первый" },
        { id: "module-2", name: "Второй" },
    ];
    const eventsService = { findAll } as unknown as EventsService;
    const modulesService = {
        search: mock(() => Promise.resolve(modules)),
    } as unknown as ModulesService;
    return {
        service: new ReportsService(eventsService, modulesService, templatePath),
        calls,
        setEvents: (next: Record<string, unknown>[]) => {
            events = next;
        },
    };
}

function documentXml(buffer: Buffer): string {
    const zip = new PizZip(buffer);
    return zip.file("word/document.xml")?.asText() ?? "";
}

describe("ReportsService", () => {
    test("uses a stable month name and the requested month boundaries", async () => {
        const { service, calls } = setup([makeEvent("module-1", "Событие")]);
        const buffer = await service.genReport(2026, 2);
        const xml = documentXml(buffer);

        expect(xml).toContain("февраль");
        expect(xml).not.toContain("март");
        expect(xml).toContain("Модуль 1. Первый");
        expect(xml).toContain("Все желающие вуза");
        expect(calls[0][0]).toEqual(new Date(2026, 1, 1));
        // 28 February 2026 (non-leap year).
        expect(calls[0][1]).toEqual(new Date(2026, 2, 0));
    });

    test("events referencing deleted modules go into a fallback group", async () => {
        const { service } = setup([
            makeEvent("module-1", "Актуальное"),
            makeEvent("deleted-module", "Осиротевшее"),
        ]);
        const xml = documentXml(await service.genReport(2026, 1));
        expect(xml).toContain("Прочее (модуль удалён)");
        expect(xml).toContain("Осиротевшее");
    });

    test("every render builds a fresh zip, so renders do not share mutated state", async () => {
        const { service, setEvents } = setup([makeEvent("module-1", "Первое")]);
        const first = documentXml(await service.genReport(2026, 3));
        setEvents([makeEvent("module-1", "Второе")]);
        const second = documentXml(await service.genReport(2026, 3));

        expect(first).toContain("Первое");
        expect(first).not.toContain("Второе");
        expect(second).toContain("Второе");
        expect(second).not.toContain("Первое");
    });
});
