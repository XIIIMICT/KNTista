import { PrismaService } from "../prisma.service";
import type {
    DeletedRowCountResponse,
    DeleteResultResponse,
    NamedEntityResponse,
    ReferenceEventStatsResponse,
    ReferenceRowResponse,
} from "./dto/responses.dto";
import { isEventActiveInCurrentMonth } from "./event-date.utils";

export type EventForeignKey = "moduleId" | "locationId" | "eventTypeId" | "responsiblePersonId";

/**
 * Fields shared by all four reference models. `number`, `isOffline` and
 * `address` are optional because only some models carry them; the mappers
 * include them only when the corresponding Prisma `select` asked for them.
 */
export interface CommonRow {
    id: string;
    number?: number;
    name: string;
    isOffline?: boolean;
    address?: string | null;
    isDeleted: boolean;
}

export interface FindFirstArgs {
    select?: { id?: boolean; name?: boolean; isDeleted?: boolean };
    where?: { id?: string; name?: string };
}

export interface FindManyArgs {
    select?: {
        id?: boolean;
        name?: boolean;
        isDeleted?: boolean;
        number?: boolean;
        isOffline?: boolean;
        address?: boolean;
    };
    where?: {
        id?: string;
        name?: string | { contains: string; mode: "insensitive" | "default" };
        isDeleted?: boolean;
    };
    orderBy?: { name?: "asc" | "desc"; number?: "asc" | "desc" };
}

export interface UpdateManyArgs {
    data: { name?: string; isDeleted?: boolean };
    where: { id?: string; isDeleted?: boolean };
}

export interface DeleteManyArgs {
    where: {
        id?: string;
        isDeleted?: boolean;
        events?: { none?: Record<string, never> };
    };
}

export interface ReferenceCreateArgs {
    data: Partial<CommonRow> & { name: string };
}

export interface ReferenceUpdateArgs {
    data: Partial<CommonRow>;
    where: { id: string };
}

/**
 * Structural subset of `Prisma.ModuleDelegate` / `Prisma.LocationDelegate` /
 * `Prisma.EventTypeDelegate` / `Prisma.ResponsiblePersonDelegate`. The argument
 * types are subtypes of the corresponding generated `Prisma.*Args`, so every
 * real delegate satisfies this interface without `unknown` shims or casts.
 */
export interface BaseModelDelegate {
    findFirst(args?: FindFirstArgs): PromiseLike<CommonRow | null>;
    findMany(args?: FindManyArgs): PromiseLike<CommonRow[]>;
    updateMany(args: UpdateManyArgs): PromiseLike<{ count: number }>;
    deleteMany(args?: DeleteManyArgs): PromiseLike<{ count: number }>;
}

export interface ReferenceModelDelegate extends BaseModelDelegate {
    create(args: ReferenceCreateArgs): PromiseLike<CommonRow>;
    update(args: ReferenceUpdateArgs): PromiseLike<CommonRow>;
}

/** Explicit mapping from a (possibly partial) Prisma row to the JSON contract. */
export function mapReferenceRow(row: CommonRow): ReferenceRowResponse {
    return {
        id: row.id,
        ...(row.number !== undefined ? { number: row.number } : {}),
        name: row.name,
        ...(row.isOffline !== undefined ? { isOffline: row.isOffline } : {}),
        ...(row.address !== undefined ? { address: row.address } : {}),
        isDeleted: row.isDeleted,
    };
}

export function compareByEventCountThenName(
    left: ReferenceEventStatsResponse,
    right: ReferenceEventStatsResponse,
): number {
    const countDiff = right.currentMonthEventCount - left.currentMonthEventCount;
    if (countDiff !== 0) {
        return countDiff;
    }
    return left.name.localeCompare(right.name);
}

interface EventWhereInput {
    moduleId?: string;
    locationId?: string;
    eventTypeId?: string;
    responsiblePersonId?: string;
}

export abstract class BaseService {
    protected constructor(
        protected readonly prisma: PrismaService,
        protected readonly model: BaseModelDelegate,
        protected readonly eventForeignKey: EventForeignKey,
    ) {}

    private buildEventWhere(id: string): EventWhereInput {
        switch (this.eventForeignKey) {
            case "moduleId":
                return { moduleId: id };
            case "locationId":
                return { locationId: id };
            case "eventTypeId":
                return { eventTypeId: id };
            case "responsiblePersonId":
                return { responsiblePersonId: id };
        }
        throw new Error("Unsupported event foreign key");
    }

    async getIdByName(name: string): Promise<string | undefined> {
        const result = await this.model.findFirst({ select: { id: true }, where: { name } });
        return result?.id;
    }

    protected async getCurrentMonthEventCounts(): Promise<Record<string, number>> {
        const events = await this.prisma.event.findMany({
            select: {
                startDates: true,
                endDate: true,
                moduleId: true,
                locationId: true,
                eventTypeId: true,
                responsiblePersonId: true,
            },
        });

        const counts: Record<string, number> = {};
        for (const event of events) {
            const foreignKeyValue = event[this.eventForeignKey];
            if (!isEventActiveInCurrentMonth(event.startDates, event.endDate)) {
                continue;
            }
            counts[foreignKeyValue] = (counts[foreignKeyValue] ?? 0) + 1;
        }
        return counts;
    }

    /** Rows plus current-month counts, before the concrete response mapping. */
    protected async findAllRows(
        select?: FindManyArgs["select"],
    ): Promise<{ items: CommonRow[]; counts: Record<string, number> }> {
        const [items, counts] = await Promise.all([
            this.model.findMany({
                select: { ...select, id: true, name: true },
                where: { isDeleted: false },
            }),
            this.getCurrentMonthEventCounts(),
        ]);
        return { items, counts };
    }

    async findAll(): Promise<ReferenceEventStatsResponse[]> {
        const { items, counts } = await this.findAllRows();
        const mapped = items.map(({ id, name }) => ({
            id,
            name,
            currentMonthEventCount: counts[id] ?? 0,
        }));

        return mapped.toSorted(compareByEventCountThenName);
    }

    async search(name?: string): Promise<NamedEntityResponse[]> {
        const nameCondition: FindManyArgs["where"] = name
            ? { name: { contains: name, mode: "insensitive" } }
            : {};
        const items = await this.model.findMany({
            select: { id: true, name: true },
            where: { isDeleted: false, ...nameCondition },
            orderBy: { name: "asc" },
        });
        return items.map(({ id, name: itemName }) => ({ id, name: itemName }));
    }

    async deleteOne(id: string): Promise<DeleteResultResponse> {
        const isUsedInEvent = !!(await this.prisma.event.findFirst({
            select: { id: true },
            where: this.buildEventWhere(id),
        }));

        if (isUsedInEvent) {
            await this.model.updateMany({ data: { isDeleted: true }, where: { id } });
            // Legacy flags are kept for compatibility; `mode` is the honest
            // description of what happened (AUDIT B-06).
            return {
                id,
                isDeleted: false,
                isMarkedAsDeleted: true,
                deleted: true,
                mode: "soft",
            };
        }

        const result = await this.model.deleteMany({ where: { id } });
        return {
            id,
            isDeleted: result.count > 0,
            isMarkedAsDeleted: false,
            deleted: result.count > 0,
            mode: "hard",
        };
    }

    async deleteUnused(): Promise<DeletedRowCountResponse> {
        const result = await this.model.deleteMany({
            where: {
                isDeleted: true,
                events: { none: {} },
            },
        });
        return { deletedRowCount: result.count };
    }
}
