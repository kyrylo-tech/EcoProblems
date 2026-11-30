"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Expand01, SearchLg } from "@untitledui/icons";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { BadgeGroup } from "@/components/base/badges/badge-groups";
import { Button } from "@/components/base/buttons/button";
import { Form } from "@/components/base/form/form";
import { ComboBox } from "@/components/base/select/combobox";
import { Select } from "@/components/base/select/select";
import { plural } from "@/lib/format";
import type { Catalog, PointSummary } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/map/interactive-map").then((module) => module.InteractiveMap), {
    ssr: false,
    loading: () => <div className="flex size-full min-h-90 items-center justify-center bg-secondary text-sm text-tertiary">Завантаження карти…</div>,
});

/** Oblast centres, largest first. */
const BIG_CITIES = [
    "Київ", "Харків", "Одеса", "Дніпро", "Львів", "Запоріжжя", "Вінниця", "Миколаїв", "Полтава", "Чернігів", "Черкаси", "Житомир",
    "Суми", "Хмельницький", "Чернівці", "Рівне", "Кропивницький", "Івано-Франківськ", "Тернопіль", "Луцьк", "Ужгород", "Херсон",
];

/** Untitled UI `hero-split-image-01`: the image half is a live OpenStreetMap with every published point. */
export const HeroSection = ({ points, catalog }: { points: PointSummary[]; catalog: Catalog | null }) => {
    const router = useRouter();
    const wasteKinds = catalog?.waste_kinds ?? [];
    const [query, setQuery] = useState("");

    // Quick pick on focus: oblast centres with the number of published points in each
    const cityItems = useMemo(() => {
        const counts = new Map<string, number>();
        points.forEach((p) => p.city && counts.set(p.city.toLocaleLowerCase("uk"), (counts.get(p.city.toLocaleLowerCase("uk")) ?? 0) + 1));
        return BIG_CITIES.map((city) => {
            const count = counts.get(city.toLocaleLowerCase("uk")) ?? 0;
            return { id: city, label: city, supportingText: count ? `${count} ${plural(count, ["точка", "точки", "точок"])}` : "поки без точок" };
        });
    }, [points]);

    const openMap = (q: string) => router.push(q ? `/map?q=${encodeURIComponent(q)}` : "/map");

    return (
        <section className="bg-primary py-12 md:py-16 lg:py-20">
            <div className="mx-auto grid w-full max-w-container items-center gap-12 px-4 md:px-8 lg:grid-cols-2 lg:gap-16">
                <div className="flex flex-col items-start">
                    <a href="/map?type=eco_problem" className="rounded-[10px] outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2">
                        <BadgeGroup size="md" addonText="Екопроблеми" iconTrailing={ArrowRight} theme="modern" color="brand">
                            Повідомляйте про звалища поруч
                        </BadgeGroup>
                    </a>

                    <h1 className="mt-4 text-display-md font-semibold text-primary md:text-display-lg lg:text-display-xl">Знайдіть, куди здати вторсировину</h1>
                    <p className="mt-4 text-lg text-balance text-tertiary md:mt-6 md:max-w-lg md:text-xl">
                        Пункти прийому й екологічні проблеми на одній карті — з адресами, графіком роботи та переліком того, що приймають.
                    </p>

                    <Form
                        role="search"
                        onSubmit={(event) => {
                            event.preventDefault();
                            openMap(query.trim());
                        }}
                        className="mt-8 flex w-full flex-col items-stretch gap-3 md:mt-10 md:max-w-120 md:flex-row md:items-start"
                    >
                        <div className="w-full md:flex-1">
                            <ComboBox
                                size="lg"
                                aria-label="Пошук на карті"
                                placeholder="Місто, вулиця або назва пункту"
                                icon={SearchLg}
                                shortcut={false}
                                allowsCustomValue
                                items={cityItems}
                                inputValue={query}
                                onInputChange={setQuery}
                                onSelectionChange={(key) => key !== null && openMap(String(key))}
                            >
                                {(item) => (
                                    <Select.Item id={item.id} supportingText={item.supportingText}>
                                        {item.label}
                                    </Select.Item>
                                )}
                            </ComboBox>
                        </div>
                        <Button type="submit" size="lg">
                            Знайти
                        </Button>
                    </Form>

                    {wasteKinds.length > 0 && (
                        <div className="mt-5 flex flex-wrap items-center gap-2">
                            <span className="text-sm text-tertiary">Шукаю, куди здати:</span>
                            {wasteKinds.map((kind) => (
                                <Button key={kind.value} color="secondary" size="xs" href={`/map?type=collection&waste=${kind.value}`}>
                                    {kind.label}
                                </Button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="relative h-100 overflow-hidden rounded-2xl shadow-xs ring-1 ring-secondary md:h-120 lg:h-140">
                    <InteractiveMap points={points} catalog={catalog} fitToPoints className="h-full min-h-0" />
                    <div className="pointer-events-none absolute inset-x-3 bottom-8 z-[400] flex flex-wrap items-end justify-between gap-3">
                        <div className="flex gap-3 rounded-lg bg-primary/90 px-3 py-2 text-xs font-medium text-secondary shadow-sm ring-1 ring-secondary">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-brand-solid" /> Пункти прийому
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-full bg-error-solid" /> Екопроблеми
                            </span>
                        </div>
                        <Button size="md" iconLeading={Expand01} href="/map" className="pointer-events-auto shadow-lg">
                            Відкрити повну карту
                        </Button>
                    </div>
                </div>
            </div>
        </section>
    );
};
