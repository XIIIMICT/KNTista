import { ModulesView } from "@/features/modules/modules-view";
import type { ModulesState } from "@/features/modules/modules-view-model";
import { errorMessage } from "@/shared/api/api-error";
import { fetchEventStats } from "@/shared/api/modules";
import { bearerHeader } from "@/shared/auth/auth-shared";
import { getAccessToken, requireUser } from "@/shared/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
    const user = await requireUser();

    let state: ModulesState;
    try {
        state = {
            rows: await fetchEventStats(bearerHeader(await getAccessToken())),
            status: "ready",
        };
    } catch (reason) {
        state = {
            message: errorMessage(reason, "Не удалось загрузить модули. Попробуйте позже."),
            status: "error",
        };
    }

    return <ModulesView email={user?.email ?? ""} state={state} />;
}
