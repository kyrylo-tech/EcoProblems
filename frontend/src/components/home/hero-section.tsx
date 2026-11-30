"use client";

import { useState } from "react";
import { ArrowRight, Expand01, SearchLg } from "@untitledui/icons";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { BadgeGroup } from "@/components/base/badges/badge-groups";
import { Button } from "@/components/base/buttons/button";
import { Form } from "@/components/base/form/form";
import { Input } from "@/components/base/input/input";
import type { PointSummary, WasteKindOption } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/map/interactive-map").then((module) => module.InteractiveMap), {
    ssr: false,
    loading: () => <div className="flex size-full min-h-90 items-center justify-center bg-secondary text-sm text-tertiary">Завантаження карти…</div>,
});

/** Untitled UI `hero-split-image-01`: the image half is a live OpenStreetMap with every published point. */
export const HeroSection = ({ points, wasteKinds }: { points: PointSummary[]; wasteKinds: WasteKindOption[] }) => {
    const router = useRouter();
    const [query, setQuery] = useState("");

    return (
        <section className="relative bg-primary py-12 md:py-16 lg:flex lg:min-h-180 lg:items-center lg:py-24">
            <div className="mx-auto flex w-full max-w-container items-center px-4 md:px-8">
                <div className="flex flex-col items-start md:max-w-3xl lg:w-1/2 lg:pr-12">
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
                            const q = query.trim();
                            router.push(q ? `/map?q=${encodeURIComponent(q)}` : "/map");
                        }}
                        className="mt-8 flex w-full flex-col items-stretch gap-3 md:mt-10 md:max-w-120 md:flex-row md:items-start"
                    >
                        <Input size="lg" name="q" type="search" icon={SearchLg} aria-label="Пошук на карті" placeholder="Місто, вулиця або назва пункту" wrapperClassName="py-0.5" value={query} onChange={setQuery} />
                        <Button type="submit" size="xl">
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
            </div>

            <div className="relative mt-12 w-full px-4 md:px-8 lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:h-full lg:w-1/2 lg:px-0">
                <div className="relative h-100 overflow-hidden rounded-2xl ring-1 ring-secondary md:h-120 lg:h-full lg:rounded-none lg:ring-0">
                    <InteractiveMap points={points} fitToPoints scrollWheelZoom={false} className="h-full min-h-0" />
                    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[400] flex flex-wrap items-end justify-between gap-3">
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
