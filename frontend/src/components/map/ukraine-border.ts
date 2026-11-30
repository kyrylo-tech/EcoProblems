/**
 * Ukraine's border from Natural Earth 1:10m (Ukraine point of view, public domain),
 * served as /geo/ukraine.geojson and loaded once per page.
 */

type LatLng = [number, number];

interface UkraineGeoJson {
    geometry: { type: "MultiPolygon"; coordinates: [number, number][][][] };
}

export interface UkraineShape {
    /** Outer rings of every part of Ukraine (mainland incl. Crimea, islands) as [lat, lng]. */
    outlines: LatLng[][];
    /** The world with Ukraine-shaped holes: everything outside Ukraine. */
    outside: LatLng[][];
}

const WORLD: LatLng[] = [
    [-89, -179],
    [-89, 179],
    [89, 179],
    [89, -179],
];

let shapePromise: Promise<UkraineShape> | null = null;

export function loadUkraineShape(): Promise<UkraineShape> {
    shapePromise ??= fetch("/geo/ukraine.geojson")
        .then((res) => {
            if (!res.ok) throw new Error(`ukraine.geojson: ${res.status}`);
            return res.json() as Promise<UkraineGeoJson>;
        })
        .then((feature) => {
            const outlines = feature.geometry.coordinates.map((polygon) => polygon[0].map(([lng, lat]) => [lat, lng] as LatLng));
            return { outlines, outside: [WORLD, ...outlines] };
        })
        .catch((error) => {
            shapePromise = null; // allow a retry on the next map
            throw error;
        });
    return shapePromise;
}

/** Panning is limited to Ukraine with a small margin. */
export const UKRAINE_MAX_BOUNDS: [LatLng, LatLng] = [
    [43.2, 20.5],
    [53.5, 41.8],
];
