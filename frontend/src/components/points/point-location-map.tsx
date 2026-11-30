"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";
import type { Catalog, OwnPoint, Page, PointSummary } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/map/interactive-map").then((module) => module.InteractiveMap), {
    ssr: false,
    loading: () => <div className="flex size-full items-center justify-center bg-secondary text-sm text-tertiary">Завантаження карти…</div>,
});

/** The point itself (highlighted) plus published points around it (GET /points?near_lat&near_lng). */
export const PointLocationMap = ({ point, catalog }: { point: OwnPoint; catalog: Catalog | null }) => {
    const [nearby, setNearby] = useState<PointSummary[]>([]);

    useEffect(() => {
        const params = new URLSearchParams({ near_lat: String(point.latitude), near_lng: String(point.longitude), limit: "25" });
        api<Page<PointSummary>>(`/points?${params}`)
            .then((page) => setNearby(page.items))
            .catch(() => setNearby([]));
    }, [point.latitude, point.longitude]);

    // The current point may be unpublished (author / admin view), so it isn't always in the nearby list
    const points = useMemo<PointSummary[]>(() => [point, ...nearby.filter((p) => p.id !== point.id)], [point, nearby]);
    const view = useMemo(() => ({ center: [point.latitude, point.longitude] as [number, number], zoom: 14 }), [point.latitude, point.longitude]);

    return (
        <InteractiveMap
            points={points}
            catalog={catalog}
            selectedId={point.id}
            openSelectedPopup={false}
            view={view}
            className="h-full min-h-0"
        />
    );
};
