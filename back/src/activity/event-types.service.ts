import { Injectable } from "@nestjs/common";

import { PrismaService } from "../prisma.service";
import { BaseReferencesService } from "./base-references.service";
import { ReferenceCreateArgs } from "./base.service";

@Injectable()
export class EventTypesService extends BaseReferencesService {
    constructor(prisma: PrismaService) {
        super(prisma, prisma.eventType, "eventTypeId");
    }

    protected buildCreateData(name: string): ReferenceCreateArgs["data"] {
        return { name };
    }
}
