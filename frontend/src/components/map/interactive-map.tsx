"use client";

import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { MarkerPin01, NavigationPointer01, Route } from "@untitledui/icons";
import L from "leaflet";
import { MapContainer, Marker, Polygon, Popup, TileLayer, useMap } from "react-leaflet";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { directionsUrl, formatAddress } from "@/lib/format";
import type { Catalog, PointSummary } from "@/lib/types";
import { cx } from "@/utils/cx";
import { UKRAINE_MAX_BOUNDS, type UkraineShape, loadUkraineShape } from "./ukraine-border";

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

/** Popup content made of Untitled UI components. */
const PointPopupCard = ({ point, catalog }: { point: PointSummary; catalog?: Catalog | null }) => {
    const isCollection = point.type === "collection";
    const wasteLabel = (value: string) => catalog?.waste_kinds.find((k) => k.value === value)?.label ?? value;
    const problemLabel = point.problem_kind ? (catalog?.eco_problem_kinds.find((k) => k.value === point.problem_kind)?.label ?? null) : null;
    const shownWaste = point.accepted_waste.slice(0, 4);

    return (
        <article className="flex flex-col">
            {point.cover_photo_url && <img src={point.cover_photo_url} alt="" className="h-32 w-full object-cover" loading="lazy" />}
            <div className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-2 pr-6">
                    <Badge type="color" size="sm" color={isCollection ? "brand" : "error"}>
                        {isCollection ? "Пункт прийому" : "Екопроблема"}
                    </Badge>
                    {point.distance_km !== null && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-tertiary">
                            <NavigationPointer01 className="size-3.5" aria-hidden="true" />
                            {point.distance_km.toFixed(1)} км
                        </span>
                    )}
                </div>
                <div className="flex flex-col gap-1">
                    <p className="text-md font-semibold text-primary">{point.title}</p>
                    <p className="flex items-start gap-1.5 text-sm text-tertiary">
                        <MarkerPin01 className="mt-0.5 size-4 shrink-0 text-fg-quaternary" aria-hidden="true" />
                        {formatAddress(point.street, point.city) || "Адресу не вказано"}
                    </p>
                </div>
                <div className="flex flex-wrap gap-1">
                    {isCollection ? (
                        <>
                            {shownWaste.map((kind) => (
                                <Badge key={kind} type="pill-color" size="sm" color="gray">
                                    {wasteLabel(kind)}
                                </Badge>
                            ))}
                            {point.accepted_waste.length > shownWaste.length && (
                                <Badge type="pill-color" size="sm" color="gray">
                                    +{point.accepted_waste.length - shownWaste.length}
                                </Badge>
                            )}
                        </>
                    ) : (
                        problemLabel && (
                            <Badge type="pill-color" size="sm" color="error">
                                {problemLabel}
                            </Badge>
                        )
                    )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" href={`/points/${point.id}`}>
                        Детальніше
                    </Button>
                    <Button size="sm" color="secondary" iconLeading={Route} href={directionsUrl(point.latitude, point.longitude)} target="_blank" rel="noopener noreferrer">
                        Маршрут
                    </Button>
                </div>
            </div>
        </article>
    );
};

interface InteractiveMapProps {
    points: PointSummary[];
    catalog?: Catalog | null;
    selectedId?: number | null;
    onSelectPoint?: (point: PointSummary) => void;
    userLocation?: Coordinates | null;
    /** Initial camera; later changes fly the map there (e.g. "near me"). */
    view?: { center: Coordinates; zoom: number };
    /** Zoom out to show every point after they load. */
    fitToPoints?: boolean;
    /** Open the selected point's popup automatically (off on the point page). */
    openSelectedPopup?: boolean;
    scrollWheelZoom?: boolean;
    /** false: a decorative background map (no zoom, drag or popups). */
    interactive?: boolean;
    className?: string;
}

function ViewController({ view }: { view?: { center: Coordinates; zoom: number } }) {
    const map = useMap();
    const isFirst = useRef(true);
    useEffect(() => {
        if (isFirst.current) {
            isFirst.current = false;
            return;
        }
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
        map.fitBounds(bounds.pad(0.08), { maxZoom: 13, animate: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, key, enabled]);
    return null;
}

/** Fly to the selected point (e.g. picked in the list) and optionally open its popup. */
function SelectedController({ selectedId, points, markers, openPopup }: { selectedId: number | null; points: PointSummary[]; markers: RefObject<Record<number, L.Marker | null>>; openPopup: boolean }) {
    const map = useMap();
    useEffect(() => {
        if (selectedId === null) return;
        const point = points.find((p) => p.id === selectedId);
        if (!point) return;
        map.flyTo([point.latitude, point.longitude], Math.max(map.getZoom(), 13), { duration: 0.6 });
        if (!openPopup) return;
        const timer = setTimeout(() => markers.current?.[selectedId]?.openPopup(), 650);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, selectedId, points.length > 0]);
    return null;
}

/** Dims everything outside Ukraine and outlines the border (Natural Earth 1:10m). */
function UkraineMask() {
    const [shape, setShape] = useState<UkraineShape | null>(null);
    useEffect(() => {
        let cancelled = false;
        loadUkraineShape()
            .then((loaded) => !cancelled && setShape(loaded))
            .catch(() => undefined); // the map still works without the mask
        return () => {
            cancelled = true;
        };
    }, []);
    if (!shape) return null;
    return (
        <>
            {/* className must be a constructor option: Leaflet ignores it in setStyle(), which is what pathOptions uses */}
            <Polygon positions={shape.outside} interactive={false} className="ukraine-mask" stroke={false} />
            <Polygon positions={shape.outlines} interactive={false} className="ukraine-outline" fill={false} />
        </>
    );
}

/** OpenStreetMap limited to Ukraine: collection points (green) and eco problems (red). */
export function InteractiveMap({
    points,
    catalog,
    selectedId = null,
    onSelectPoint,
    userLocation,
    view,
    fitToPoints = false,
    openSelectedPopup = true,
    scrollWheelZoom = true,
    interactive = true,
    className,
}: InteractiveMapProps) {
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
            zoomSnap={0.25}
            maxBounds={interactive ? UKRAINE_MAX_BOUNDS : undefined}
            maxBoundsViscosity={1}
            scrollWheelZoom={interactive && scrollWheelZoom}
            dragging={interactive}
            zoomControl={interactive}
            doubleClickZoom={interactive}
            touchZoom={interactive}
            boxZoom={interactive}
            keyboard={interactive}
            className={cx("h-[min(70vh,720px)] min-h-100 w-full", className)}
            aria-label="Інтерактивна карта точок"
        >
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <UkraineMask />

            <ViewController view={view} />
            <FitToPoints points={points} enabled={fitToPoints} />
            <SelectedController selectedId={selectedId} points={points} markers={markers} openPopup={openSelectedPopup} />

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
                        interactive={interactive}
                        keyboard={interactive}
                        eventHandlers={{ click: () => onSelectPoint?.(point) }}
                    >
                        {interactive && (
                            <Popup className="point-map-popup" minWidth={272} maxWidth={272}>
                                <PointPopupCard point={point} catalog={catalog} />
                            </Popup>
                        )}
                    </Marker>
                );
            })}
        </MapContainer>
    );
}
