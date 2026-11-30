"use client";

import { AlertTriangle, MarkerPin01, ShieldTick } from "@untitledui/icons";
import dynamic from "next/dynamic";
import { Avatar } from "@/components/base/avatar/avatar";
import { Button } from "@/components/base/buttons/button";
import { ADD_POINT_HREF } from "@/components/marketing/header-navigation/header";
import type { PointSummary } from "@/lib/types";

const InteractiveMap = dynamic(() => import("@/components/map/interactive-map").then((module) => module.InteractiveMap), {
    ssr: false,
    loading: () => <div className="size-full bg-secondary" />,
});

/** Shifted west so Ukraine sits to the right of the text on wide screens. */
const BACKGROUND_VIEW = { center: [48.7, 25.5] as [number, number], zoom: 6 };
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";

const FEATURES = [
    {
        icon: MarkerPin01,
        title: "Пункти прийому",
        text: "Куди здати вторсировину — з адресою, графіком і переліком того, що приймають.",
    },
    {
        icon: AlertTriangle,
        title: "Екопроблеми",
        text: "Звалища, забруднення та вирубка, про які повідомляють мешканці.",
    },
    {
        icon: ShieldTick,
        title: "Модерація",
        text: "Кожну точку перевіряють перед публікацією на карті.",
    },
];

const TEAM: { name: string; photo?: string }[] = [
    { name: "Кирило Біцай", photo: "https://kyrylo.tech/avatars/official.jpg" },
    { name: "Артемій Ващенок" },
    { name: "Андрій Мисак" },
    { name: "Владислав Гросарчук" },
    { name: "Ілля Кругляк" },
    { name: "Нестор-Іван Гунят" },
    { name: "Денис Бартосевич" },
    { name: "Тимур Постернак" },
];

const initials = (name: string) =>
    name
        .split(/[\s-]+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase();

export const AboutScreen = ({ points }: { points: PointSummary[] }) => (
    <>
        {/* Hero over a live background map */}
        <section className="relative isolate overflow-hidden border-b border-secondary">
            <div className="absolute inset-0 -z-10" aria-hidden="true">
                <InteractiveMap points={points} view={BACKGROUND_VIEW} interactive={false} className="h-full min-h-0" />
            </div>
            <div
                className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-r from-bg-primary via-bg-primary/85 to-bg-primary/0 max-md:via-bg-primary/90 max-md:to-bg-primary/60"
                aria-hidden="true"
            />
            <div className="mx-auto flex min-h-110 max-w-container items-center px-4 py-16 md:min-h-130 md:px-8 md:py-20">
                <div className="flex max-w-xl flex-col items-start">
                    <span className="text-sm font-semibold text-brand-secondary md:text-md">Про проєкт</span>
                    <h1 className="mt-3 text-display-md font-semibold text-primary md:text-display-lg">Eco Guard</h1>
                    <p className="mt-4 text-lg text-tertiary md:text-xl">
                        Відкрита карта пунктів прийому вторсировини та екологічних проблем України, яку наповнюють люди.
                    </p>
                    <div className="mt-8 flex flex-col-reverse gap-3 self-stretch sm:flex-row sm:self-start">
                        <Button color="secondary" size="lg" href="/map">
                            Відкрити карту
                        </Button>
                        <Button size="lg" href={ADD_POINT_HREF}>
                            Додати точку
                        </Button>
                    </div>
                </div>
            </div>
        </section>

        <section className="bg-primary py-12 md:py-16">
            <div className="mx-auto max-w-container px-4 md:px-8">
                <h2 className="text-display-xs font-semibold text-primary md:text-display-sm">Що на карті</h2>
                <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {FEATURES.map(({ icon, title, text }) => (
                        <li key={title} className="flex gap-4 rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary ring-inset">
                            <FeaturedIcon icon={icon} size="md" color="brand" theme="light" className="shrink-0" />
                            <div>
                                <h3 className="text-md font-semibold text-primary">{title}</h3>
                                <p className="mt-1 text-sm text-tertiary">{text}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </section>

        <section className="border-t border-secondary bg-primary py-12 md:py-16">
            <div className="mx-auto max-w-container px-4 md:px-8">
                <div className="flex max-w-3xl flex-col">
                    <span className="text-sm font-semibold text-brand-secondary md:text-md">Команда</span>
                    <h2 className="mt-3 text-display-xs font-semibold text-primary md:text-display-sm">Хто створив Eco Guard</h2>
                    <p className="mt-3 text-md text-tertiary md:text-lg">
                        Проєкт створено в рамках навчального проєкту у Львівському національному університеті імені Івана Франка.
                    </p>
                </div>
                <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:grid-cols-8">
                    {TEAM.map(({ name, photo }) => (
                        <li key={name} className="flex flex-col items-center gap-3 text-center">
                            <Avatar size="2xl" src={photo} initials={initials(name)} alt={name} />
                            <p className="text-sm font-semibold text-primary">{name}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    </>
);
