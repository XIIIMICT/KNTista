"use client";

import { useRouter } from "next/navigation";

import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { MetricCard } from "@/components/arc/metric-card/metric-card";
import { Skeleton } from "@/components/arc/skeleton/skeleton";
import {
    SortableDataTable,
    type DataColumn,
} from "@/components/arc/sortable-data-table/sortable-data-table";
import { SignOutButton } from "@/features/auth/sign-out-button";
import type { ModuleRow } from "@/shared/api/modules";

import { summarizeModules, type ModulesState } from "./modules-view-model";

import styles from "./modules-view.module.css";

const columns: DataColumn<ModuleRow>[] = [
    { key: "number", label: "№", numeric: true, width: 72 },
    { key: "name", label: "Модуль" },
    { key: "currentMonthEventCount", label: "Активности в месяце", numeric: true, width: 200 },
];

export function ModulesView({ email, state }: { email: string; state: ModulesState }) {
    const router = useRouter();
    const summary = state.status === "ready" ? summarizeModules(state.rows) : null;

    return (
        <main className={styles.page}>
            <header className={styles.header}>
                <div className={styles.heading}>
                    <h1 className={styles.title}>Модули</h1>
                    <p className={styles.description}>
                        Список модулей факультета с количеством активностей за текущий месяц.
                    </p>
                </div>
                <div className={styles.account}>
                    {email.length > 0 && <span className={styles.email}>{email}</span>}
                    <SignOutButton />
                </div>
            </header>

            <section
                aria-busy={state.status === "loading"}
                aria-label="Сводка по модулям"
                className={styles.metrics}
            >
                {summary ? (
                    <>
                        <MetricCard
                            context="В справочнике"
                            label="Модулей"
                            value={summary.moduleCount}
                        />
                        <MetricCard
                            context="За текущий месяц"
                            label="Активностей"
                            value={summary.totalEvents}
                        />
                        <MetricCard
                            context="Максимум у одного модуля"
                            label="Активностей в модуле"
                            value={summary.maxEvents}
                        />
                    </>
                ) : (
                    [0, 1, 2].map((index) => (
                        <Skeleton className={styles.metricSkeleton ?? ""} key={index} lines={2} />
                    ))
                )}
            </section>

            <section aria-labelledby="modules-table-title" className={styles.card}>
                <h2 className={styles.sectionTitle} id="modules-table-title">
                    Таблица модулей
                </h2>

                {state.status === "error" ? (
                    <Alert tone="danger" title="Не удалось загрузить модули">
                        <span>{state.message}</span>
                        <Button onClick={() => router.refresh()} size="sm" variant="secondary">
                            Повторить
                        </Button>
                    </Alert>
                ) : state.status === "loading" ? (
                    <Skeleton label="Загрузка модулей" lines={6} />
                ) : state.rows.length === 0 ? (
                    <EmptyState
                        description="Модули появятся после того, как их добавит администратор."
                        label="Пустой справочник модулей"
                        title="Пока нет модулей"
                    />
                ) : (
                    <div className={styles.tableScroll}>
                        <SortableDataTable
                            caption="Таблица модулей"
                            columns={columns}
                            defaultSort={{ direction: "asc", key: "number" }}
                            emptyMessage="Пока нет модулей"
                            itemName={{ one: "модуль", other: "модулей" }}
                            rowKey="id"
                            rows={state.rows}
                        />
                    </div>
                )}
            </section>
        </main>
    );
}
