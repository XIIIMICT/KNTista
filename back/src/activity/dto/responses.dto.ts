/**
 * Explicit JSON contracts of the activity endpoints. The shapes are frozen by
 * the frontend; these types describe the values returned after mapping, never
 * raw Prisma rows.
 */

export interface NamedEntityResponse {
    id: string;
    name: string;
}

export interface ReferenceEventStatsResponse extends NamedEntityResponse {
    currentMonthEventCount: number;
}

export interface ModuleEventStatsResponse extends NamedEntityResponse {
    number: number;
    currentMonthEventCount: number;
}

export interface LocationResponse extends NamedEntityResponse {
    isOffline: boolean;
    address: string | null;
}

export interface LocationEventStatsResponse extends LocationResponse {
    currentMonthEventCount: number;
}

/** A reference row as returned by POST/PUT; optional fields mirror the model. */
export interface ReferenceRowResponse {
    id: string;
    number?: number;
    name: string;
    isOffline?: boolean;
    address?: string | null;
    isDeleted: boolean;
}

export interface SimpleReferenceRowResponse extends NamedEntityResponse {
    isDeleted: boolean;
}

export interface ModuleRowResponse extends NamedEntityResponse {
    number: number;
    isDeleted: boolean;
}

export interface LocationRowResponse extends LocationResponse {
    isDeleted: boolean;
}

export interface DeleteResultResponse {
    id: string;
    isDeleted: boolean;
    isMarkedAsDeleted: boolean;
    deleted: boolean;
    mode: "soft" | "hard";
}

export interface DeletedRowCountResponse {
    deletedRowCount: number;
}

export interface InsertResultResponse<T> {
    insertedOrRestored: T | null;
}

export interface UpdateResultResponse<T> {
    updated: T | null;
}

export interface EventResponse {
    id: string;
    moduleId: string;
    startDates: Date[];
    endDate: Date | null;
    locationId: string;
    name: string;
    eventTypeId: string;
    responsiblePersonId: string;
    participantsCount: number;
    links: string[];
    createdAt: Date;
    updatedAt: Date;
}

export interface EventModuleProjectionResponse {
    number: number;
    name: string;
}

export interface EventLocationProjectionResponse {
    name: string;
    address: string | null;
    isOffline: boolean;
}

export interface EventNamedProjectionResponse {
    name: string;
}

export interface EventWithRelationsResponse extends EventResponse {
    module: EventModuleProjectionResponse;
    location: EventLocationProjectionResponse;
    eventType: EventNamedProjectionResponse;
    responsiblePerson: EventNamedProjectionResponse;
}

export interface ReportRowResponse {
    dates: string | number;
    venue: string | number;
    isOffline: string | number;
    name: string | number;
    eventType: string | number;
    responsiblePerson: string | number;
    participantsCount: string | number;
    links: string | number;
}

export interface ReportModuleResponse {
    module: string;
    rows: ReportRowResponse[];
}

export interface ReportRenderResponse {
    year: number;
    month: string;
    modules: ReportModuleResponse[];
}
