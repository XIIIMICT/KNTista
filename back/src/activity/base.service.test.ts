import { describe, expect, test } from "bun:test";

import { PrismaService } from "../prisma.service";
import { BaseReferencesService } from "./base-references.service";
import {
    BaseService,
    type ReferenceCreateArgs,
    type ReferenceModelDelegate,
    type ReferenceUpdateArgs,
} from "./base.service";

function createModel(overrides: Partial<ReferenceModelDelegate> = {}) {
    const calls: string[] = [];
    const track = <T extends (...args: never[]) => unknown>(name: string, fn: T) =>
        ((...args: Parameters<T>) => {
            calls.push(name);
            return fn(...args);
        }) as T;

    const model: ReferenceModelDelegate = {
        findFirst: track("findFirst", () => Promise.resolve(null)),
        findMany: track("findMany", () => Promise.resolve([])),
        create: track("create", (_args: ReferenceCreateArgs) =>
            Promise.resolve({ id: "created-id", name: "Name", isDeleted: false }),
        ),
        update: track("update", (_args: ReferenceUpdateArgs) =>
            Promise.resolve({ id: "id-1", name: "Name", isDeleted: false }),
        ),
        updateMany: track("updateMany", () => Promise.resolve({ count: 1 })),
        deleteMany: track("deleteMany", () => Promise.resolve({ count: 1 })),
    };
    for (const [name, fn] of Object.entries(overrides)) {
        Object.assign(model, { [name]: track(name, fn as never) });
    }
    return { model, calls };
}

function createPrisma(eventFirst: unknown, eventMany: unknown[] = []) {
    return {
        event: {
            findFirst: () => Promise.resolve(eventFirst),
            findMany: () => Promise.resolve(eventMany),
        },
    } as unknown as PrismaService;
}

class TestBaseService extends BaseService {
    constructor(prisma: PrismaService, model: ReferenceModelDelegate) {
        super(prisma, model, "moduleId");
    }
}

class TestReferencesService extends BaseReferencesService {
    constructor(prisma: PrismaService, model: ReferenceModelDelegate) {
        super(prisma, model, "moduleId");
    }

    protected buildCreateData(name: string) {
        return { name };
    }
}

describe("BaseService", () => {
    test("getIdByName unwraps the delegate result", async () => {
        const { model } = createModel({
            findFirst: () => Promise.resolve({ id: "id-1", name: "Module", isDeleted: false }),
        });
        const service = new TestBaseService(createPrisma(null), model);
        expect(await service.getIdByName("Module")).toBe("id-1");
    });

    test("findAll counts only events active in the current month and sorts by count, then name", async () => {
        const now = new Date();
        const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const { model } = createModel({
            findMany: () =>
                Promise.resolve([
                    { id: "a", name: "Альфа", isDeleted: false },
                    { id: "b", name: "Бета", isDeleted: false },
                    { id: "c", name: "Вета", isDeleted: false },
                ]),
        });
        const prisma = createPrisma(null, [
            { moduleId: "b", startDates: [thisMonth], endDate: null },
            { moduleId: "a", startDates: [thisMonth], endDate: null },
            { moduleId: "a", startDates: [thisMonth], endDate: null },
        ]);
        const rows = await new TestBaseService(prisma, model).findAll();
        expect(rows.map((row) => row.id)).toEqual(["a", "b", "c"]);
        expect(rows.map((row) => row.currentMonthEventCount)).toEqual([2, 1, 0]);
    });

    test("deleteOne soft-deletes a referenced row and hard-deletes an unused one", async () => {
        const softModel = createModel();
        const softResult = await new TestBaseService(
            createPrisma({ id: "e1" }),
            softModel.model,
        ).deleteOne("id-1");
        expect(softResult.mode).toBe("soft");
        // The FK check goes to prisma.event, not to the model delegate.
        expect(softModel.calls).toEqual(["updateMany"]);

        const hardModel = createModel();
        const hardResult = await new TestBaseService(createPrisma(null), hardModel.model).deleteOne(
            "id-2",
        );
        expect(hardResult.mode).toBe("hard");
        expect(hardResult.isDeleted).toBe(true);
        expect(hardModel.calls).toEqual(["deleteMany"]);
    });

    test("deleteUnused reports the deleted row count", async () => {
        const { model } = createModel({ deleteMany: () => Promise.resolve({ count: 5 }) });
        expect(await new TestBaseService(createPrisma(null), model).deleteUnused()).toEqual({
            deletedRowCount: 5,
        });
    });
});

describe("BaseReferencesService", () => {
    test("insert restores a soft-deleted row", async () => {
        const { model, calls } = createModel({
            findFirst: () => Promise.resolve({ id: "id-1", name: "Name", isDeleted: true }),
            update: () => Promise.resolve({ id: "id-1", name: "Name", isDeleted: false }),
        });
        const result = await new TestReferencesService(createPrisma(null), model).insert("Name");
        expect(result.insertedOrRestored).toEqual({
            id: "id-1",
            name: "Name",
            isDeleted: false,
        });
        expect(calls).toEqual(["findFirst", "update"]);
    });

    test("insert returns null for an already active row and creates a new one otherwise", async () => {
        const existing = createModel({
            findFirst: () => Promise.resolve({ id: "id-1", name: "Name", isDeleted: false }),
        });
        expect(
            (await new TestReferencesService(createPrisma(null), existing.model).insert("Name"))
                .insertedOrRestored,
        ).toBe(null);
        expect(existing.calls).toEqual(["findFirst"]);

        const fresh = createModel();
        const result = await new TestReferencesService(createPrisma(null), fresh.model).insert(
            "Name",
        );
        expect(result.insertedOrRestored).toEqual({
            id: "created-id",
            name: "Name",
            isDeleted: false,
        });
        expect(fresh.calls).toEqual(["findFirst", "create"]);
    });

    test("updateOne reloads the row only when something was updated", async () => {
        const { model, calls } = createModel({
            updateMany: () => Promise.resolve({ count: 1 }),
            findFirst: () => Promise.resolve({ id: "id-1", name: "New", isDeleted: false }),
        });
        expect(
            await new TestReferencesService(createPrisma(null), model).updateOne("id-1", "New"),
        ).toEqual({
            updated: { id: "id-1", name: "New", isDeleted: false },
        });
        expect(calls).toEqual(["updateMany", "findFirst"]);

        const missing = createModel({ updateMany: () => Promise.resolve({ count: 0 }) });
        expect(
            await new TestReferencesService(createPrisma(null), missing.model).updateOne(
                "id-2",
                "New",
            ),
        ).toEqual({
            updated: null,
        });
    });
});
