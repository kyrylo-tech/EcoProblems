import { ApiError, api } from "@/lib/api";
import type { AdminPoint, OwnPoint, Page, PointComment, PointStatus, PointType, User, UserRole } from "@/lib/types";

/** Browser-side calls to FastAPI's /api/admin/* (the proxy adds the admin's Bearer token). */

type Query = Record<string, string | number | boolean | null | undefined>;

function withQuery(path: string, query: Query): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
}

const post = <T>(path: string, body?: unknown) =>
    api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const adminApi = {
    points: (query: { status?: PointStatus; type?: PointType; is_hidden?: boolean; q?: string; limit: number; offset: number }) =>
        api<Page<AdminPoint>>(withQuery("/admin/points", query)),
    approvePoint: (id: number) => post<AdminPoint>(`/admin/points/${id}/approve`),
    rejectPoint: (id: number, reason: string) => post<AdminPoint>(`/admin/points/${id}/reject`, { reason }),
    hidePoint: (id: number) => post<AdminPoint>(`/admin/points/${id}/hide`),
    unhidePoint: (id: number) => post<AdminPoint>(`/admin/points/${id}/unhide`),
    deletePoint: (id: number) => api<string>(`/points/${id}`, { method: "DELETE" }),

    comments: (query: { is_hidden?: boolean; point_id?: number; limit: number; offset: number }) =>
        api<Page<PointComment>>(withQuery("/admin/comments", query)),
    hideComment: (id: number) => post<PointComment>(`/admin/comments/${id}/hide`),
    unhideComment: (id: number) => post<PointComment>(`/admin/comments/${id}/unhide`),
    deleteComment: (id: number) => api<string>(`/comments/${id}`, { method: "DELETE" }),

    users: (query: { role?: UserRole; q?: string; limit: number; offset: number }) => api<Page<User>>(withQuery("/admin/users", query)),
    setRole: (id: number, role: UserRole) => api<User>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify({ role }) }),
};

export const commentsApi = {
    list: (pointId: number, query: { limit: number; offset: number }) => api<Page<PointComment>>(withQuery(`/points/${pointId}/comments`, query)),
    create: (pointId: number, text: string) => post<PointComment>(`/points/${pointId}/comments`, { text }),
    remove: (id: number) => api<string>(`/comments/${id}`, { method: "DELETE" }),
};

export const myPointsApi = {
    list: (query: { status?: PointStatus; limit: number; offset: number }) => api<Page<OwnPoint>>(withQuery("/points/mine", query)),
    remove: (id: number) => api<string>(`/points/${id}`, { method: "DELETE" }),
};

/** FastAPI error → Ukrainian message for the UI. */
export function errorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        const detail = (error.body as { detail?: unknown } | null)?.detail;
        if (typeof detail === "string") return detail;
        if (Array.isArray(detail) && typeof detail[0]?.msg === "string") return detail[0].msg;
        if (error.status === 401) return "Сесія завершилась. Увійдіть знову.";
        if (error.status === 403) return "Недостатньо прав для цієї дії.";
    }
    return "Не вдалося виконати дію. Спробуйте ще раз.";
}
