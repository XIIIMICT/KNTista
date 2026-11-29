import fs from "fs";
import path from "path";

import { Injectable, Optional } from "@nestjs/common";
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

import type {
    ReportModuleResponse,
    ReportRenderResponse,
    ReportRowResponse,
} from "./dto/responses.dto";
import { getMonthName } from "./event-date.utils";
import { EventsService } from "./events.service";
import { ModulesService } from "./modules.service";

const TEMPLATE_FILENAME = "report-template.docx";
const ORPHAN_MODULE_KEY = "__missing_module__";

/** Resolve the template relative to the module first, then to the workspace. */
function resolveTemplatePath(): string {
    const candidates = [
        typeof __dirname !== "undefined"
            ? path.join(__dirname, "assets", TEMPLATE_FILENAME)
            : undefined,
        path.resolve(process.cwd(), "dist", "activity", "assets", TEMPLATE_FILENAME),
        path.resolve(process.cwd(), "src", "activity", "assets", TEMPLATE_FILENAME),
    ].filter((candidate): candidate is string => candidate !== undefined);

    const found = candidates.find((candidate) => fs.existsSync(candidate));
    if (!found) {
        throw new Error(`Report template not found. Tried: ${candidates.join(", ")}`);
    }
    return found;
}

const EMPTY_ROW: ReportRowResponse = {
    dates: "",
    venue: "",
    isOffline: "",
    name: "",
    eventType: "",
    responsiblePerson: "",
    participantsCount: "",
    links: "",
};

@Injectable()
export class ReportsService {
    private readonly templateBuffer: Buffer;

    constructor(
        private readonly eventsService: EventsService,
        private readonly modulesService: ModulesService,
        @Optional() templatePath?: string,
    ) {
        // Cache the bytes, never a PizZip instance: docxtemplater mutates the
        // zip during render, so sharing one across requests races (AUDIT R-03).
        this.templateBuffer = fs.readFileSync(templatePath ?? resolveTemplatePath());
    }

    private getDoc() {
        return new Docxtemplater(new PizZip(this.templateBuffer), {
            paragraphLoop: true,
            linebreaks: true,
        });
    }

    private static numPadStart2(num: number) {
        return num.toString().padStart(2, "0");
    }

    private static getDates(startDates: Date[], endDate: Date | null) {
        let dates = startDates
            .map(
                (date) =>
                    `${this.numPadStart2(date.getDate())}.${this.numPadStart2(date.getMonth() + 1)}`,
            )
            .join(", ");
        if (endDate) {
            dates += ` — ${this.numPadStart2(endDate.getDate())}.${this.numPadStart2(endDate.getMonth() + 1)}`;
        }
        return dates;
    }

    private static getVenue(name: string, address: string | null) {
        let venue = name;
        if (address) {
            venue += `\n(${address})`;
        }
        return venue;
    }

    // -1 and 0 are sentinel values documented in EventsCreateBodyDto.
    private static mapParticipantsCount(participantsCount: number) {
        switch (participantsCount) {
            case -1:
                return "Все желающие вуза";
            case 0:
                return "Все желающие факультета";
            default:
                return participantsCount;
        }
    }

    private async mapModulesAndEvents(
        startDate: Date,
        endDate: Date,
    ): Promise<ReportModuleResponse[]> {
        const [events, modules] = await Promise.all([
            this.eventsService.findAll(startDate, endDate),
            this.modulesService.search(),
        ]);
        const modulesWithRows: Record<string, ReportModuleResponse> = {};
        modules.forEach(
            ({ id, name }, index) =>
                (modulesWithRows[id] = { module: `Модуль ${index + 1}. ${name}`, rows: [] }),
        );

        for (const event of events) {
            // Events may reference a soft-deleted module that is absent from
            // search(); put them in a visible fallback group (AUDIT R-06).
            const key = event.moduleId in modulesWithRows ? event.moduleId : ORPHAN_MODULE_KEY;
            (modulesWithRows[key] ??= { module: "Прочее (модуль удалён)", rows: [] }).rows.push({
                dates: ReportsService.getDates(
                    event.startDates.map((date) => new Date(date)),
                    event.endDate ? new Date(event.endDate) : null,
                ),
                venue: ReportsService.getVenue(event.location.name, event.location.address),
                isOffline: event.location.isOffline ? "Очно" : "Онлайн",
                name: event.name,
                eventType: event.eventType.name,
                responsiblePerson: event.responsiblePerson.name,
                participantsCount: ReportsService.mapParticipantsCount(event.participantsCount),
                links: event.links.join(", "),
            });
        }

        return Object.values(modulesWithRows).map((moduleWithRows) => {
            if (moduleWithRows.rows.length === 0) {
                moduleWithRows.rows.push({ ...EMPTY_ROW });
            }
            return {
                module: moduleWithRows.module,
                rows: moduleWithRows.rows,
            };
        });
    }

    async genReport(year: number, month: number): Promise<Buffer> {
        const doc = this.getDoc();
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);
        const modulesToRender = await this.mapModulesAndEvents(startDate, endDate);
        const data: ReportRenderResponse = {
            year,
            month: getMonthName(month),
            modules: modulesToRender,
        };
        await doc.renderAsync(data);
        return doc.getZip().generate({ type: "nodebuffer" });
    }
}
