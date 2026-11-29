"use client";

import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";

import styles from "./status.module.css";

export default function ErrorPage({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <main className={styles.page}>
            <section className={styles.card}>
                <h1 className={styles.title}>Что-то пошло не так</h1>
                <Alert tone="danger" title="Страница не загрузилась">
                    Попробуйте ещё раз. Если проблема повторится, обратитесь к администратору.
                </Alert>
                {error.digest && <p className={styles.detail}>Код ошибки: {error.digest}</p>}
                <Button onClick={reset}>Повторить</Button>
            </section>
        </main>
    );
}
