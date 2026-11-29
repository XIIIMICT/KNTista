import { PrismaService } from "../prisma.service";
import {
    BaseService,
    mapReferenceRow,
    ReferenceCreateArgs,
    ReferenceModelDelegate,
} from "./base.service";
import { EventForeignKey } from "./base.service";
import type {
    InsertResultResponse,
    ReferenceRowResponse,
    UpdateResultResponse,
} from "./dto/responses.dto";

export abstract class BaseReferencesService extends BaseService {
    declare protected readonly model: ReferenceModelDelegate;

    protected constructor(
        prisma: PrismaService,
        model: ReferenceModelDelegate,
        eventForeignKey: EventForeignKey,
    ) {
        super(prisma, model, eventForeignKey);
    }

    protected abstract buildCreateData(
        name: string,
    ): ReferenceCreateArgs["data"] | Promise<ReferenceCreateArgs["data"]>;

    async insert(name: string): Promise<InsertResultResponse<ReferenceRowResponse>> {
        const existing = await this.model.findFirst({
            select: { id: true, isDeleted: true },
            where: { name },
        });
        if (existing) {
            if (existing.isDeleted) {
                const updated = await this.model.update({
                    where: { id: existing.id },
                    data: { isDeleted: false },
                });
                return { insertedOrRestored: mapReferenceRow(updated) };
            }
            return { insertedOrRestored: null };
        }

        const created = await this.model.create({ data: await this.buildCreateData(name) });
        return { insertedOrRestored: mapReferenceRow(created) };
    }

    async updateOne(
        id: string,
        newName: string,
    ): Promise<UpdateResultResponse<ReferenceRowResponse>> {
        const result = await this.model.updateMany({ data: { name: newName }, where: { id } });
        if (result.count > 0) {
            const updated = await this.model.findFirst({ where: { id } });
            return { updated: updated ? mapReferenceRow(updated) : null };
        }
        return { updated: null };
    }
}
