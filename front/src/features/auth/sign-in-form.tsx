"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import { PasswordField } from "@/components/arc/password-field/password-field";
import { errorMessage } from "@/shared/api/api-error";
import { fetchJson } from "@/shared/api/client";

import styles from "./sign-in-form.module.css";

export function SignInForm({ next }: { next: string | undefined }) {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setPending(true);
        try {
            await fetchJson<{ ok: boolean }>("/api/auth/sign-in", {
                body: JSON.stringify({ email, password }),
                credentials: "same-origin",
                headers: { "content-type": "application/json" },
                method: "POST",
            });
            router.replace(next ?? "/");
            router.refresh();
        } catch (reason) {
            setError(errorMessage(reason, "Не удалось войти. Попробуйте позже."));
        } finally {
            setPending(false);
        }
    }

    return (
        <main className={styles.page}>
            <section className={styles.card} aria-labelledby="sign-in-title">
                <h1 className={styles.title} id="sign-in-title">
                    Вход в KNTista
                </h1>
                <p className={styles.description}>
                    Войдите, чтобы посмотреть модули и активности профбюро.
                </p>

                {error && (
                    <Alert tone="danger" title="Вход не выполнен">
                        {error}
                    </Alert>
                )}

                <form
                    className={styles.form}
                    noValidate={false}
                    onSubmit={(event) => void submit(event)}
                >
                    <Input
                        autoComplete="username"
                        label="Электронная почта"
                        name="email"
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        type="email"
                        value={email}
                    />
                    <PasswordField
                        autoComplete="current-password"
                        label="Пароль"
                        messages={{
                            hidePassword: "Скрыть пароль",
                            showPassword: "Показать пароль",
                        }}
                        name="password"
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        value={password}
                    />
                    <Button loading={pending} size="lg" type="submit">
                        Войти
                    </Button>
                </form>
            </section>
        </main>
    );
}
