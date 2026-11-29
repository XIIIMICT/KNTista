/** Small JSON payload used by the compose healthcheck. */

export const dynamic = "force-dynamic";

export function GET(): Response {
    return Response.json({ service: "kntista-front", status: "ok" });
}
