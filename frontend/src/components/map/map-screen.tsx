"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MarkerPin01, NavigationPointer01, SearchLg, XClose } from "@untitledui/icons";
import dynamic from "next/dynamic";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Badge } from "@/components/base/badges/badges";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { InlineAlert } from "@/components/admin/shared";
import { api } from "@/lib/api";
import { formatAddress, plural } from "@/lib/format";
import type { Catalog, EcoProblemKind, Page, PointSummary, PointType, WasteKind } from "@/lib/types";
import { cx } from "@/utils/cx";
import type { Coordinates } from "./interactive-map";

const InteractiveMap = dynamic(() => import("@/components/map/interactive-map").then((module) => module.InteractiveMap), {
    ssr: false,
    loading: () => <div className="flex h-full min-h-100 items-center justify-center bg-secondary text-sm text-tertiary">Завантаження карти…</div>,
});

export type MapTypeFilter = "all" | PointType;

export interface MapInitialState {
    type: MapTypeFilter;
    q: string;
    waste: WasteKind | null;
    problemKind: EcoProblemKind | null;
    pointId: number | null;
}

function useDebounced<T>(value: T, delay = 350): T {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return debounced;
}

/** Map explorer: every filter goes to GET /api/points (type, q, waste, problem_kind, near_lat/near_lng). */
export function MapScreen({ catalog, initial }: { catalog: Catalog | null; initial: MapInitialState }) {
    const [type, setType] = useState<MapTypeFilter>(initial.type);
    const [search, setSearch] = useState(initial.q);
    const q = useDebounced(search.trim());
    const [waste, setWaste] = useState<WasteKind | null>(initial.waste);
    const [problemKind, setProblemKind] = useState<EcoProblemKind | null>(initial.problemKind);
    const [near, setNear] = useState<Coordinates | null>(null);
    const [view, setView] = useState<{ center: Coordinates; zoom: number } | undefined>(undefined);
    const [selectedId, setSelectedId] = useState<number | null>(initial.pointId);

    const [points, setPoints] = useState<PointSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isLocating, setIsLocating] = useState(false);
    const [locationError, setLocationError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);

    const params = useMemo(() => {
        const p = new URLSearchParams({ limit: "500" });
        if (type !== "all") p.set("type", type);
        if (q) p.set("q", q);
        if (type === "collection" && waste) p.set("waste", waste);
        if (type === "eco_problem" && problemKind) p.set("problem_kind", problemKind);
        if (near) {
            p.set("near_lat", String(near[0]));
            p.set("near_lng", String(near[1]));
        }
        return p;
    }, [type, q, waste, problemKind, near]);

    // Keep the URL shareable (without limit / location)
    useEffect(() => {
        const url = new URLSearchParams();
        if (type !== "all") url.set("type", type);
        if (q) url.set("q", q);
        if (type === "collection" && waste) url.set("waste", waste);
        if (type === "eco_problem" && problemKind) url.set("problem_kind", problemKind);
        if (selectedId !== null) url.set("point", String(selectedId));
        const qs = url.toString();
        // history.replaceState keeps Next's router in sync without re-rendering the page on the server
        window.history.replaceState(null, "", qs ? `/map?${qs}` : "/map");
    }, [type, q, waste, problemKind, selectedId]);

    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);
        api<Page<PointSummary>>(`/points?${params}`)
            .then((page) => {
                if (cancelled) return;
                setPoints(page.items);
                setTotal(page.total);
                setError(null);
            })
            .catch(() => !cancelled && setError("Не вдалося завантажити точки. Перевірте з’єднання та спробуйте ще раз."))
            .finally(() => !cancelled && setIsLoading(false));
        return () => {
            cancelled = true;
        };
    }, [params, reloadKey]);

    // A point opened via ?point= : scroll the list to it once the results arrive
    const scrolledToInitial = useRef(false);
    useEffect(() => {
        if (scrolledToInitial.current || selectedId === null || points.length === 0) return;
        scrolledToInitial.current = true;
        listRef.current?.querySelector(`[data-point-id="${selectedId}"]`)?.scrollIntoView({ block: "center" });
    }, [points, selectedId]);

    const selectPoint = (id: number) => {
        setSelectedId(id);
        listRef.current?.querySelector(`[data-point-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };

    const locate = () => {
        setLocationError(null);
        if (near) {
            setNear(null);
            return;
        }
        if (!navigator.geolocation) {
            setLocationError("Ваш браузер не підтримує визначення геолокації.");
            return;
        }
        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const center: Coordinates = [position.coords.latitude, position.coords.longitude];
                setNear(center);
                setView({ center, zoom: 12 });
                setIsLocating(false);
            },
            (err) => {
                setLocationError(err.code === err.PERMISSION_DENIED ? "Доступ до геолокації заборонено. Дозвольте його в налаштуваннях браузера." : "Не вдалося визначити ваше місцезнаходження.");
                setIsLocating(false);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
    };

    const hasFilters = Boolean(q || waste || problemKind || type !== "all");
    const resetFilters = () => {
        setType("all");
        setSearch("");
        setWaste(null);
        setProblemKind(null);
    };

    const wasteLabel = (value: string) => catalog?.waste_kinds.find((k) => k.value === value)?.label ?? value;
    const problemLabel = (value: string | null) => (value ? (catalog?.eco_problem_kinds.find((k) => k.value === value)?.label ?? value) : null);

    return (
        <div className="bg-primary py-6 md:py-10">
            <div className="mx-auto flex w-full max-w-container flex-col gap-5 px-4 md:px-8">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">Карта</h1>
                        <p className="mt-1 text-md text-tertiary">Пункти прийому вторсировини та екологічні проблеми по всій Україні.</p>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex flex-col gap-3 rounded-2xl bg-primary p-3 shadow-xs ring-1 ring-secondary md:p-4 lg:flex-row lg:items-center">
                    <ButtonGroup size="sm" aria-label="Тип точок" selectedKeys={[type]} disallowEmptySelection onSelectionChange={(keys) => setType([...keys][0] as MapTypeFilter)} className="max-w-full shrink-0 overflow-x-auto">
                        <ButtonGroupItem id="all">Усі</ButtonGroupItem>
                        <ButtonGroupItem id="collection">Пункти прийому</ButtonGroupItem>
                        <ButtonGroupItem id="eco_problem">Екопроблеми</ButtonGroupItem>
                    </ButtonGroup>

                    {type === "collection" && catalog && (
                        <Select
                            aria-label="Вид вторсировини"
                            size="sm"
                            className="lg:w-52"
                            placeholder="Будь-яка вторсировина"
                            value={waste ?? "any"}
                            onChange={(value) => setWaste(value === "any" ? null : (value as WasteKind))}
                            items={[{ id: "any", label: "Будь-яка вторсировина" }, ...catalog.waste_kinds.map((k) => ({ id: k.value, label: k.label }))]}
                        >
                            {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
                        </Select>
                    )}
                    {type === "eco_problem" && catalog && (
                        <Select
                            aria-label="Вид проблеми"
                            size="sm"
                            className="lg:w-60"
                            value={problemKind ?? "any"}
                            onChange={(value) => setProblemKind(value === "any" ? null : (value as EcoProblemKind))}
                            items={[{ id: "any", label: "Будь-які проблеми" }, ...catalog.eco_problem_kinds.map((k) => ({ id: k.value, label: k.label }))]}
                        >
                            {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
                        </Select>
                    )}

                    <Input size="sm" icon={SearchLg} aria-label="Пошук" placeholder="Місто, вулиця або назва" value={search} onChange={setSearch} className="flex-1" />

                    <div className="flex gap-2">
                        <Button color={near ? "primary" : "secondary"} size="sm" iconLeading={near ? XClose : NavigationPointer01} isLoading={isLocating} onClick={locate} className="whitespace-nowrap">
                            {near ? "Скинути «поруч»" : "Поруч зі мною"}
                        </Button>
                        {hasFilters && (
                            <Button color="link-gray" size="sm" onClick={resetFilters} className="self-center whitespace-nowrap">
                                Скинути фільтри
                            </Button>
                        )}
                    </div>
                </div>

                {locationError && <InlineAlert tone="error" onClose={() => setLocationError(null)}>{locationError}</InlineAlert>}
                {error && (
                    <InlineAlert tone="error">
                        {error}{" "}
                        <Button color="link-destructive" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
                            Спробувати ще раз
                        </Button>
                    </InlineAlert>
                )}

                {/* List + map */}
                <div className="grid gap-4 lg:h-[calc(100dvh-14rem)] lg:min-h-160 lg:grid-cols-[minmax(320px,400px)_1fr]">
                    <div className="order-2 flex min-h-0 flex-col overflow-hidden rounded-2xl bg-primary shadow-xs ring-1 ring-secondary lg:order-1">
                        <div className="flex items-center justify-between gap-2 border-b border-secondary px-4 py-3">
                            <p className="text-sm font-semibold text-primary" aria-live="polite">
                                {isLoading ? "Завантаження…" : `${total} ${plural(total, ["точка", "точки", "точок"])}`}
                            </p>
                            {near && <span className="text-xs text-tertiary">від найближчих</span>}
                        </div>
                        {!isLoading && points.length === 0 ? (
                            <EmptyState size="sm" className="py-10">
                                <EmptyState.Header pattern="none">
                                    <EmptyState.FeaturedIcon icon={SearchLg} color="gray" />
                                </EmptyState.Header>
                                <EmptyState.Content className="mb-0 px-4">
                                    <EmptyState.Title>Нічого не знайдено</EmptyState.Title>
                                    <EmptyState.Description>Спробуйте інший запит або скиньте фільтри.</EmptyState.Description>
                                </EmptyState.Content>
                                {hasFilters && (
                                    <EmptyState.Footer className="mt-4">
                                        <Button color="secondary" size="sm" onClick={resetFilters}>
                                            Скинути фільтри
                                        </Button>
                                    </EmptyState.Footer>
                                )}
                            </EmptyState>
                        ) : (
                            <ul ref={listRef} className="max-h-120 flex-1 divide-y divide-border-secondary overflow-y-auto lg:max-h-none">
                                {points.map((point) => {
                                    const isSelected = point.id === selectedId;
                                    return (
                                        <li key={point.id} data-point-id={point.id}>
                                            <button
                                                type="button"
                                                onClick={() => selectPoint(point.id)}
                                                aria-pressed={isSelected}
                                                className={cx(
                                                    "flex w-full cursor-pointer gap-3 px-4 py-3 text-left outline-focus-ring transition duration-100 ease-linear hover:bg-primary_hover focus-visible:outline-2 focus-visible:-outline-offset-2",
                                                    isSelected && "bg-brand-primary_alt hover:bg-brand-primary_alt",
                                                )}
                                            >
                                                <span
                                                    className={cx("mt-1.5 size-2.5 shrink-0 rounded-full", point.type === "collection" ? "bg-brand-solid" : "bg-error-solid")}
                                                    aria-hidden="true"
                                                />
                                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                                    <span className="flex items-start justify-between gap-2">
                                                        <span className="text-sm font-semibold text-primary">{point.title}</span>
                                                        {point.distance_km !== null && <span className="shrink-0 text-xs font-medium text-tertiary">{point.distance_km.toFixed(1)} км</span>}
                                                    </span>
                                                    <span className="text-sm text-tertiary">{formatAddress(point.street, point.city) || "Адресу не вказано"}</span>
                                                    <span className="flex flex-wrap gap-1">
                                                        {point.type === "collection" ? (
                                                            point.accepted_waste.map((kind) => (
                                                                <Badge key={kind} type="pill-color" size="sm" color={kind === waste ? "brand" : "gray"}>
                                                                    {wasteLabel(kind)}
                                                                </Badge>
                                                            ))
                                                        ) : (
                                                            <Badge type="pill-color" size="sm" color="error">
                                                                {problemLabel(point.problem_kind) ?? "Екопроблема"}
                                                            </Badge>
                                                        )}
                                                    </span>
                                                    {isSelected && (
                                                        <span className="mt-1 flex gap-3">
                                                            <Button color="link-color" size="sm" href={`/points/${point.id}`}>
                                                                Детальніше
                                                            </Button>
                                                        </span>
                                                    )}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>

                    <div className="relative order-1 h-[60vh] min-h-90 overflow-hidden rounded-2xl shadow-xs ring-1 ring-secondary lg:order-2 lg:h-auto">
                        <InteractiveMap
                            points={points}
                            catalog={catalog}
                            selectedId={selectedId}
                            onSelectPoint={(point) => selectPoint(point.id)}
                            userLocation={near}
                            view={view}
                            fitToPoints={!near && selectedId === null}
                            className="h-full min-h-0"
                        />
                        <div className="pointer-events-none absolute bottom-8 left-3 z-[400] flex gap-3 rounded-lg bg-primary/90 px-3 py-2 text-xs font-medium text-secondary shadow-sm ring-1 ring-secondary">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-brand-solid" /> Пункти прийому
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-error-solid" /> Екопроблеми
                            </span>
                        </div>
                    </div>
                </div>
                <p className="flex items-center gap-1.5 text-sm text-tertiary">
                    <MarkerPin01 className="size-4" aria-hidden="true" />
                    Оберіть точку в списку або на карті, щоб побачити деталі та прокласти маршрут.
                </p>
            </div>
        </div>
    );
}
