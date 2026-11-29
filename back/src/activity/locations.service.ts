import { Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma.service";
import { BaseService, compareByEventCountThenName } from "./base.service";
import type {
    InsertResultResponse,
    LocationEventStatsResponse,
    LocationResponse,
    LocationRowResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";

@Injectable()
export class LocationsService extends BaseService {
    constructor(prisma: PrismaService) {
        super(prisma, prisma.location, "locationId");
    }

    async findAll(): Promise<LocationEventStatsResponse[]> {
        const { items, counts } = await this.findAllRows({
            id: true,
            name: true,
            isOffline: true,
            address: true,
        });
        return items
            .map(({ id, name, isOffline, address }) => ({
                id,
                name,
                isOffline: isOffline ?? false,
                address: address ?? null,
                currentMonthEventCount: counts[id] ?? 0,
            }))
            .toSorted(compareByEventCountThenName);
    }

    async search(
        name?: string,
        isOffline?: boolean,
        address?: string | null,
    ): Promise<LocationResponse[]> {
        const where = {
            isDeleted: false,
            ...(name
                ? {
                      name: {
                          contains: name,
                          mode: "insensitive" as const,
                      },
                  }
                : {}),
            ...(isOffline === undefined ? {} : { isOffline }),
            ...(address === undefined
                ? {}
                : address === null
                  ? { address: null }
                  : {
                        address: {
                            contains: address,
                            mode: "insensitive" as const,
                        },
                    }),
        };

        const items = await this.prisma.location.findMany({
            select: {
                id: true,
                name: true,
                isOffline: true,
                address: true,
            },
            where,
            orderBy: { name: "asc" },
        });
        return items.map(({ id, name: itemName, isOffline: offline, address: itemAddress }) => ({
            id,
            name: itemName,
            isOffline: offline,
            address: itemAddress,
        }));
    }

    async insert(
        name: string,
        isOffline: boolean,
        address?: string | null,
    ): Promise<InsertResultResponse<LocationRowResponse>> {
        const existing = await this.prisma.location.findUnique({
            where: { name_isOffline: { name, isOffline } },
        });
        if (existing) {
            if (existing.isDeleted) {
                const updated = await this.prisma.location.update({
                    where: { id: existing.id },
                    data: { isDeleted: false },
                });
                return { insertedOrRestored: LocationsService.toRowResponse(updated) };
            }
            return { insertedOrRestored: null };
        }

        const created = await this.prisma.location.create({
            data: { name, isOffline, address },
        });
        return { insertedOrRestored: LocationsService.toRowResponse(created) };
    }

    async updateOne(
        id: string,
        {
            name,
            isOffline,
            address,
        }: { name?: string; isOffline?: boolean; address?: string | null },
    ): Promise<UpdateResultResponse<LocationRowResponse>> {
        const data = {
            ...(name !== undefined && { name }),
            ...(address !== undefined && { address }),
            ...(isOffline !== undefined && { isOffline }),
        };

        if (Object.keys(data).length === 0) {
            return { updated: null };
        }

        const result = await this.prisma.location.updateMany({
            data,
            where: { id },
        });
        if (result.count > 0) {
            const updated = await this.prisma.location.findFirst({ where: { id } });
            return { updated: updated ? LocationsService.toRowResponse(updated) : null };
        }
        return { updated: null };
    }

    private static toRowResponse(row: {
        id: string;
        name: string;
        isOffline: boolean;
        address: string | null;
        isDeleted: boolean;
    }): LocationRowResponse {
        return {
            id: row.id,
            name: row.name,
            isOffline: row.isOffline,
            address: row.address,
            isDeleted: row.isDeleted,
        };
    }
}
