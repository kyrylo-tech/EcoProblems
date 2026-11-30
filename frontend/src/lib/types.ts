/** Mirrors backend/app/schemas — keep in sync with /api/docs. */

export type PointType = "eco_problem" | "collection";
export type PointStatus = "pending" | "approved" | "rejected";
export type UserRole = "user" | "admin";
export type WasteKind = "plastic" | "glass" | "paper" | "metal" | "batteries" | "textile";
export type EcoProblemKind =
    | "illegal_dump"
    | "overflowing_bins"
    | "waste_burning"
    | "water_pollution"
    | "air_pollution"
    | "soil_contamination"
    | "illegal_logging"
    | "greenery_damage"
    | "hazardous_waste"
    | "other";
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface User {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    role: UserRole;
    created_at: string;
}

export interface TokenResponse {
    access_token: string;
    token_type: "bearer";
    user: User;
}

export interface Page<T> {
    items: T[];
    total: number;
    limit: number;
    offset: number;
}

export interface Option<T extends string> {
    value: T;
    label: string;
}

export interface WasteKindOption extends Option<WasteKind> {
    description: string;
    accepted: string;
    not_accepted: string;
    color: string;
}

export interface EcoProblemKindOption extends Option<EcoProblemKind> {
    description: string;
    color: string;
}

export interface Catalog {
    user_roles: Option<UserRole>[];
    point_types: Option<PointType>[];
    point_statuses: Option<PointStatus>[];
    weekdays: (Option<Weekday> & { short_label: string })[];
    eco_problem_kinds: EcoProblemKindOption[];
    waste_kinds: WasteKindOption[];
    preparation_tips: string[];
}

export interface Stats {
    collection_points: number;
    eco_problems: number;
    cities: number;
    waste_kinds: number;
}

export interface DayHours {
    opens: string;
    closes: string;
}

/** null — no restrictions (24/7); a null day — day off. */
export type Schedule = Record<Weekday, DayHours | null> | null;

export interface PointSummary {
    id: number;
    type: PointType;
    title: string;
    latitude: number;
    longitude: number;
    city: string | null;
    street: string | null;
    problem_kind: EcoProblemKind | null;
    accepted_waste: WasteKind[];
    schedule: Schedule;
    /** Collection point whose working hours are unknown (schedule is null). */
    schedule_unknown: boolean;
    cover_photo_url: string | null;
    created_at: string;
    distance_km: number | null;
}

export interface PointPhoto {
    id: number;
    url: string;
    created_at: string;
}

export interface PointDetail extends PointSummary {
    description: string | null;
    photos: PointPhoto[];
}

/** Public author info attached to points and comments. */
export interface Author {
    id: number;
    first_name: string;
    last_name: string;
}

/** Moderation fields returned for points in /points/mine and /admin/points. */
export interface PointModeration {
    status: PointStatus;
    rejection_reason: string | null;
    is_hidden: boolean;
    moderated_at: string | null;
    updated_at: string;
    comments_count: number;
}

export interface OwnPoint extends PointDetail, PointModeration {
    author: Author;
}

/** /admin/points: admins also see the author's email and role. */
export interface AdminPoint extends PointDetail, PointModeration {
    author: User;
}

export interface PointComment {
    id: number;
    point_id: number;
    text: string;
    author: Author;
    is_hidden: boolean;
    created_at: string;
}
