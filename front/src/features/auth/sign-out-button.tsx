"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/arc/button/button";
import { errorMessage } from "@/shared/api/api-error";
import { fetchJson } from "@/shared/api/client";

import styles from "./sign-out-button.module.css";

export function SignOutButton() {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function signOut() {
        setError(null);
        setPending(true);
        try {
            await fetchJson("/api/auth/sign-out", {
                credentials: "same-origin",
                method: "POST",
            });
            router.replace("/sign-in");
            router.refresh();
        } catch (reason) {
            setError(errorMessage(reason, "Не удалось выйти. Попробуйте позже."));
        } finally {
            setPending(false);
        }
    }

    return (
        <span className={styles.account}>
            <Button variant="secondary" size="sm" loading={pending} onClick={() => void signOut()}>
                Выйти
            </Button>
            {error && (
                <span className={styles.error} role="alert">
                    {error}
                </span>
            )}
        </span>
    );
}
