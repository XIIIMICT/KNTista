import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "@/features/auth/sign-in-form";
import { safeReturnPath } from "@/shared/auth/auth-shared";
import { getCurrentUser } from "@/shared/auth/session";

export const metadata: Metadata = {
    title: "Вход | KNTista",
};

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function SignInPage({
    searchParams,
}: {
    searchParams: Promise<SearchParams>;
}) {
    if (await getCurrentUser()) redirect("/");

    const params = await searchParams;
    const requested = typeof params.next === "string" ? params.next : undefined;
    return <SignInForm next={safeReturnPath(requested)} />;
}
