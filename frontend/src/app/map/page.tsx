import type { Metadata } from "next";
import { type MapInitialState, MapScreen } from "@/components/map/map-screen";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog, EcoProblemKind, WasteKind } from "@/lib/types";

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = {
    title: "Карта",
    description: "Інтерактивна карта пунктів прийому вторсировини та екологічних проблем України.",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export default async function MapPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const params = await searchParams;
    const catalog = await fetchBackend<Catalog>("/catalog");

    const type = first(params.type);
    const waste = first(params.waste);
    const problemKind = first(params.problem_kind);
    const point = first(params.point);

    const initial: MapInitialState = {
        type: type === "collection" || type === "eco_problem" ? type : "all",
        q: first(params.q),
        waste: catalog?.waste_kinds.some((k) => k.value === waste) ? (waste as WasteKind) : null,
        problemKind: catalog?.eco_problem_kinds.some((k) => k.value === problemKind) ? (problemKind as EcoProblemKind) : null,
        pointId: /^\d+$/.test(point) ? Number(point) : null,
    };
    // A waste filter implies collection points
    if (initial.waste && initial.type === "all") initial.type = "collection";
    if (initial.problemKind && initial.type === "all") initial.type = "eco_problem";

    return <MapScreen catalog={catalog} initial={initial} />;
}
