import { BadRequestException, Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma.service";
import { BaseReferencesService } from "./base-references.service";
import { ReferenceCreateArgs } from "./base.service";
import type {
    ModuleEventStatsResponse,
    ModuleRowResponse,
    NamedEntityResponse,
} from "./dto/responses.dto";

@Injectable()
export class ModulesService extends BaseReferencesService {
    constructor(prisma: PrismaService) {
        super(prisma, prisma.module, "moduleId");
    }

    protected async buildCreateData(name: string): Promise<ReferenceCreateArgs["data"]> {
        return { number: (await this.getMaxNumber()) + 1, name };
    }

    async findAll(): Promise<ModuleEventStatsResponse[]> {
        const [items, counts] = await Promise.all([
            this.prisma.module.findMany({
                select: {
                    id: true,
                    name: true,
                    number: true,
                },
                where: { isDeleted: false },
                orderBy: { number: "asc" },
            }),
            this.getCurrentMonthEventCounts(),
        ]);

        return items.map(({ id, name, number }) => ({
            id,
            name,
            number,
            currentMonthEventCount: counts[id] ?? 0,
        }));
    }

    async search(name?: string): Promise<NamedEntityResponse[]> {
        const items = await this.prisma.module.findMany({
            select: { id: true, name: true },
            where: {
                isDeleted: false,
                ...(name
                    ? {
                          name: {
                              contains: name,
                              mode: "insensitive" as const,
                          },
                      }
                    : {}),
            },
            orderBy: { number: "asc" },
        });
        return items.map(({ id, name: itemName }) => ({ id, name: itemName }));
    }

    async getMaxNumber(): Promise<number> {
        // All rows count: Module.number is unique, including soft-deleted ones.
        const result = await this.prisma.module.aggregate({
            _max: { number: true },
        });
        return result._max.number ?? 0;
    }

    async updateNumbers(ids: string[]): Promise<ModuleRowResponse[]> {
        const notPassedIds = await this.prisma.module.findMany({
            select: { id: true },
            where: { id: { notIn: ids } },
            orderBy: { number: "asc" },
        });
        // Never mutate the caller's array (AUDIT B-01).
        const allIds = [...ids, ...notPassedIds.map((item) => item.id)];

        if (allIds.length > 100) {
            // SmallInt-backed numbering has 100 slots by product convention.
            throw new BadRequestException("Нельзя задать порядок более чем для 100 модулей");
        }

        const updatedRows = await this.prisma.$transaction(async (tx) => {
            const updatedResults: {
                id: string;
                number: number;
                name: string;
                isDeleted: boolean;
            }[] = [];
            // Iterate entries rather than a user-controlled `.length` bound
            // (CodeQL js/loop-bound-injection). The 100-slot cap above still
            // applies before we get here.
            for (const [index, id] of allIds.entries()) {
                const updated = await tx.module.update({
                    where: { id },
                    data: { number: index + 1 },
                });
                updatedResults.push(updated);
            }
            return updatedResults;
        });

        return updatedRows.map(({ id, number, name, isDeleted }) => ({
            id,
            number,
            name,
            isDeleted,
        }));
    }
}
