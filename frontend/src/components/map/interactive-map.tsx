"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { directionsUrl, formatAddress } from "@/lib/format";
import type { PointSummary } from "@/lib/types";
import { cx } from "@/utils/cx";

export type Coordinates = [number, number];

/** Center of Ukraine. */
export const UKRAINE_VIEW = { center: [48.6, 31.3] as Coordinates, zoom: 6 };

const markerIcon = (kind: "collection" | "problem" | "user", selected = false) =>
    L.divIcon({
        className: "point-map-marker",
        html: `<span class="point-map-marker__dot point-map-marker__dot--${kind}${selected ? " point-map-marker__dot--selected" : ""}"></span>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -12],
    });

interface InteractiveMapProps {
    points: PointSummary[];
    selectedId?: number | null;
    onSelectPoint?: (point: PointSummary) => void;
    userLocation?: Coordinates | null;
    /** Fly here whenever the object changes (e.g. "near me"). */
    view?: { center: Coordinates; zoom: number };
    /** Zoom out to show every point after they load. */
    fitToPoints?: boolean;
    scrollWheelZoom?: boolean;
    className?: string;
}

function ViewController({ view }: { view?: { center: Coordinates; zoom: number } }) {
    const map = useMap();
    useEffect(() => {
        if (view) map.flyTo(view.center, view.zoom, { duration: 0.8 });
    }, [map, view]);
    return null;
}

function FitToPoints({ points, enabled }: { points: PointSummary[]; enabled: boolean }) {
    const map = useMap();
    const key = points.map((p) => p.id).join(",");
    useEffect(() => {
        if (!enabled || points.length === 0) return;
        const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude] as Coordinates));
        map.fitBounds(bounds.pad(0.15), { maxZoom: 13, animate: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, key, enabled]);
    return null;
}

/** OpenStreetMap with collection points (green) and eco problems (red). */
export function InteractiveMap({ points, selectedId = null, onSelectPoint, userLocation, view, fitToPoints = false, scrollWheelZoom = true, className }: InteractiveMapProps) {
    const icons = useMemo(
        () => ({
            collection: markerIcon("collection"),
            collectionSelected: markerIcon("collection", true),
            problem: markerIcon("problem"),
            problemSelected: markerIcon("problem", true),
            user: markerIcon("user"),
        }),
        [],
    );
    const markers = useRef<Record<number, L.Marker | null>>({});

    return (
        <MapContainer
            center={view?.center ?? UKRAINE_VIEW.center}
            zoom={view?.zoom ?? UKRAINE_VIEW.zoom}
            minZoom={5}
            maxZoom={18}
            scrollWheelZoom={scrollWheelZoom}
            className={cx("h-[min(70vh,720px)] min-h-100 w-full", className)}
            aria-label="Інтерактивна карта точок"
        >
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <ViewController view={view} />
            <FitToPoints points={points} enabled={fitToPoints} />
            <SelectedController selectedId={selectedId} points={points} markers={markers} />
            {userLocation && <Marker position={userLocation} icon={icons.user} keyboard={false} interactive={false} />}
            {points.map((point) => {
                const isSelected = point.id === selectedId;
                const icon = point.type === "collection" ? (isSelected ? icons.collectionSelected : icons.collection) : isSelected ? icons.problemSelected : icons.problem;
                return (
                    <Marker
                        key={point.id}
                        ref={(marker) => {
                            markers.current[point.id] = marker;
                        }}
                        position={[point.latitude, point.longitude]}
                        icon={icon}
                        zIndexOffset={isSelected ? 1000 : 0}
                        eventHandlers={{ click: () => onSelectPoint?.(point) }}
                    >
                        <Popup className="point-map-popup" minWidth={220} maxWidth={280}>
                            <article className="flex flex-col gap-2">
                                {point.cover_photo_url && <img src={point.cover_photo_url} alt="" className="h-28 w-full rounded-lg object-cover" loading="lazy" />}
                                <div>
                                    <p className="text-xs font-semibold text-brand-secondary">{point.type === "collection" ? "Пункт прийому" : "Екопроблема"}</p>
                                    <p className="font-semibold text-primary">{point.title}</p>
                                    <p className="mt-0.5 text-sm text-tertiary">{formatAddress(point.street, point.city) || "Адресу не вказано"}</p>
                                    {point.distance_km !== null && <p className="mt-0.5 text-sm text-tertiary">≈ {point.distance_km.toFixed(1)} км від вас</p>}
                                </div>
                                <div className="flex gap-3 text-sm font-semibold">
                                    <a href={`/points/${point.id}`} className="text-brand-secondary underline-offset-2 hover:underline">
                                        Детальніше
                                    </a>
                                    <a href={directionsUrl(point.latitude, point.longitude)} target="_blank" rel="noopener noreferrer" className="text-tertiary underline-offset-2 hover:underline">
                                        Маршрут
                                    </a>
                                </div>
                            </article>
                        </Popup>
                    </Marker>
                );
            })}
        </MapContainer>
    );
}

/** Fly to the selected point and open its popup (e.g. when picked in the list). */
function SelectedController({ selectedId, points, markers }: { selectedId: number | null; points: PointSummary[]; markers: React.RefObject<Record<number, L.Marker | null>> }) {
    const map = useMap();
    useEffect(() => {
        if (selectedId === null) return;
        const point = points.find((p) => p.id === selectedId);
        if (!point) return;
        map.flyTo([point.latitude, point.longitude], Math.max(map.getZoom(), 13), { duration: 0.6 });
        const timer = setTimeout(() => markers.current?.[selectedId]?.openPopup(), 650);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, selectedId]);
    return null;
}
