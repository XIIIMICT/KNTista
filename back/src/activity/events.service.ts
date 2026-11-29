import { BadRequestException, Injectable } from "@nestjs/common";

import { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../prisma.service";
import type {
    DeletedRowCountResponse,
    EventResponse,
    EventWithRelationsResponse,
    InsertResultResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";
import { isEventWithinRange } from "./event-date.utils";
import { EventTypesService } from "./event-types.service";
import { LocationsService } from "./locations.service";
import { ModulesService } from "./modules.service";
import { ResponsiblePersonsService } from "./responsible-persons.service";

interface EventWithRelationsRow extends EventResponse {
    module: { number: number; name: string };
    location: { name: string; address: string | null; isOffline: boolean };
    eventType: { name: string };
    responsiblePerson: { name: string };
}

@Injectable()
export class EventsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly eventTypesService: EventTypesService,
        private readonly modulesService: ModulesService,
        private readonly locationsService: LocationsService,
        private readonly responsiblePersonsService: ResponsiblePersonsService,
    ) {}

    private async resolveModuleId(module: { id?: string; name?: string }) {
        if (module.id) {
            return module.id;
        }
        if (!module.name) {
            return undefined;
        }
        return this.modulesService.getIdByName(module.name);
    }

    private async resolveResponsiblePersonId(responsiblePerson: { id?: string; name?: string }) {
        if (responsiblePerson.id) {
            return responsiblePerson.id;
        }
        if (!responsiblePerson.name) {
            return undefined;
        }
        return this.responsiblePersonsService.getIdByName(responsiblePerson.name);
    }

    private async resolveEventTypeId(eventType: { id?: string; name?: string }) {
        if (eventType.id) {
            return eventType.id;
        }
        if (!eventType.name) {
            return undefined;
        }
        return (
            (await this.eventTypesService.getIdByName(eventType.name)) ??
            (await this.eventTypesService.insert(eventType.name)).insertedOrRestored?.id
        );
    }

    private async resolveLocationId(location: {
        id?: string;
        data?: { name: string; isOffline: boolean; address?: string | null };
    }) {
        if (location.id) {
            return location.id;
        }
        if (!location.data) {
            return undefined;
        }
        return (
            (await this.locationsService.getIdByName(location.data.name)) ??
            (
                await this.locationsService.insert(
                    location.data.name,
                    location.data.isOffline,
                    location.data.address,
                )
            ).insertedOrRestored?.id
        );
    }

    /** Reference lookups/creations that must commit together with the event. */
    private async resolveLocationIdInTx(
        tx: Prisma.TransactionClient,
        location: {
            id?: string;
            data?: { name: string; isOffline: boolean; address?: string | null };
        },
    ) {
        if (location.id) {
            return location.id;
        }
        if (!location.data) {
            return undefined;
        }
        const { name, isOffline, address } = location.data;
        const existing = await tx.location.findFirst({
            where: { name, isOffline },
            select: { id: true, isDeleted: true },
        });
        if (existing) {
            if (existing.isDeleted) {
                await tx.location.update({
                    where: { id: existing.id },
                    data: { isDeleted: false },
                });
            }
            return existing.id;
        }
        const created = await tx.location.create({
            data: { name, isOffline, address: address ?? null },
        });
        return created.id;
    }

    private async resolveEventTypeIdInTx(
        tx: Prisma.TransactionClient,
        eventType: { id?: string; name?: string },
    ) {
        if (eventType.id) {
            return eventType.id;
        }
        if (!eventType.name) {
            return undefined;
        }
        const existing = await tx.eventType.findFirst({
            where: { name: eventType.name },
            select: { id: true, isDeleted: true },
        });
        if (existing) {
            if (existing.isDeleted) {
                await tx.eventType.update({
                    where: { id: existing.id },
                    data: { isDeleted: false },
                });
            }
            return existing.id;
        }
        const created = await tx.eventType.create({ data: { name: eventType.name } });
        return created.id;
    }

    private static toEventResponse(event: EventResponse): EventResponse {
        return {
            id: event.id,
            moduleId: event.moduleId,
            startDates: event.startDates,
            endDate: event.endDate,
            locationId: event.locationId,
            name: event.name,
            eventTypeId: event.eventTypeId,
            responsiblePersonId: event.responsiblePersonId,
            participantsCount: event.participantsCount,
            links: event.links,
            createdAt: event.createdAt,
            updatedAt: event.updatedAt,
        };
    }

    private static toEventWithRelationsResponse(
        event: EventWithRelationsRow,
    ): EventWithRelationsResponse {
        return {
            ...EventsService.toEventResponse(event),
            module: { number: event.module.number, name: event.module.name },
            location: {
                name: event.location.name,
                address: event.location.address,
                isOffline: event.location.isOffline,
            },
            eventType: { name: event.eventType.name },
            responsiblePerson: { name: event.responsiblePerson.name },
        };
    }

    async findAll(startDate?: Date, endDate?: Date): Promise<EventWithRelationsResponse[]> {
        const currentDate = new Date();
        startDate ??= new Date(currentDate.getFullYear(), currentDate.getMonth());
        endDate ??= new Date(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0));

        const events = await this.prisma.event.findMany({
            include: {
                module: {
                    select: {
                        number: true,
                        name: true,
                    },
                },
                location: {
                    select: {
                        name: true,
                        address: true,
                        isOffline: true,
                    },
                },
                eventType: {
                    select: {
                        name: true,
                    },
                },
                responsiblePerson: {
                    select: {
                        name: true,
                    },
                },
            },
        });

        return events
            .filter((event) =>
                isEventWithinRange(event.startDates, event.endDate, startDate, endDate),
            )
            .map((event) => EventsService.toEventWithRelationsResponse(event));
    }

    async insert({
        module,
        startDates,
        endDate,
        location,
        name,
        eventType,
        responsiblePerson,
        participantsCount,
        links,
    }: {
        module: { id?: string; name?: string };
        startDates: Date[];
        endDate?: Date | null;
        location: {
            id?: string;
            data?: { name: string; isOffline: boolean; address?: string | null };
        };
        name: string;
        eventType: { id?: string; name?: string };
        responsiblePerson: { id?: string; name?: string };
        participantsCount: number;
        links: string[];
    }): Promise<InsertResultResponse<EventResponse>> {
        const moduleId = await this.resolveModuleId(module);
        const responsiblePersonId = await this.resolveResponsiblePersonId(responsiblePerson);

        // Auto-created reference rows and the event are one atomic unit: a
        // failure must not leave orphaned dictionaries behind (AUDIT B-03).
        const created = await this.prisma.$transaction(async (tx) => {
            const locationId = await this.resolveLocationIdInTx(tx, location);
            const eventTypeId = await this.resolveEventTypeIdInTx(tx, eventType);

            if (!moduleId || !locationId || !eventTypeId || !responsiblePersonId) {
                throw new BadRequestException("Не заполнены обязательные поля события");
            }

            const sortedStartDates = startDates.toSorted((a, b) => a.getTime() - b.getTime());
            return tx.event.create({
                data: {
                    moduleId,
                    startDates: sortedStartDates,
                    endDate: endDate ?? null,
                    locationId,
                    name,
                    eventTypeId,
                    responsiblePersonId,
                    participantsCount,
                    links,
                },
            });
        });

        return { insertedOrRestored: EventsService.toEventResponse(created) };
    }

    async updateOne(
        id: string,
        {
            module,
            startDates,
            endDate,
            location,
            name,
            eventType,
            responsiblePerson,
            participantsCount,
            links,
        }: {
            module?: {
                id?: string;
                name?: string;
            };
            startDates?: Date[];
            endDate?: Date | null;
            location?: {
                id?: string;
                data?: { name: string; isOffline: boolean; address?: string | null };
            };
            name?: string;
            eventType?: {
                id?: string;
                name?: string;
            };
            responsiblePerson?: {
                id?: string;
                name?: string;
            };
            participantsCount?: number;
            links?: string[];
        },
    ): Promise<UpdateResultResponse<EventResponse>> {
        const moduleId = module ? await this.resolveModuleId(module) : undefined;
        const responsiblePersonId = responsiblePerson
            ? await this.resolveResponsiblePersonId(responsiblePerson)
            : undefined;
        const locationId = location ? await this.resolveLocationId(location) : undefined;
        const eventTypeId = eventType ? await this.resolveEventTypeId(eventType) : undefined;

        const sortedStartDates = startDates?.toSorted((a, b) => a.getTime() - b.getTime());
        const endDateValue = endDate === undefined ? undefined : (endDate ?? null);

        const data = {
            ...(moduleId !== undefined && { moduleId }),
            ...(sortedStartDates !== undefined && { startDates: sortedStartDates }),
            ...(endDate !== undefined && { endDate: endDateValue }),
            ...(locationId !== undefined && { locationId }),
            ...(name !== undefined && { name }),
            ...(eventTypeId !== undefined && { eventTypeId }),
            ...(responsiblePersonId !== undefined && { responsiblePersonId }),
            ...(participantsCount !== undefined && { participantsCount }),
            ...(links !== undefined && { links }),
        };

        if (Object.keys(data).length === 0) {
            return { updated: null };
        }

        const result = await this.prisma.event.updateMany({
            data,
            where: { id },
        });
        if (result.count > 0) {
            const updated = await this.prisma.event.findFirst({ where: { id } });
            return { updated: updated ? EventsService.toEventResponse(updated) : null };
        }
        return { updated: null };
    }

    async deleteMany(ids: string[]): Promise<DeletedRowCountResponse> {
        const result = await this.prisma.event.deleteMany({ where: { id: { in: ids } } });
        return { deletedRowCount: result.count };
    }
}
