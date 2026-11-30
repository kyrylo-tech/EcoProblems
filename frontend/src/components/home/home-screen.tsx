"use client";

import type { Catalog, PointSummary, Stats } from "@/lib/types";
import { BusinessCtaSection } from "./business-cta-section";
import { EcoProblemsSection } from "./eco-problems-section";
import { HeroSection } from "./hero-section";
import { HowItWorksSection } from "./how-it-works-section";
import { MetricsSection } from "./metrics-section";
import { WasteKindsSection } from "./waste-kinds-section";

interface HomeScreenProps {
    stats: Stats | null;
    catalog: Catalog | null;
    points: PointSummary[];
}

/** Landing: overview + entry points. Searching and filtering happen on /map. */
export const HomeScreen = ({ stats, catalog, points }: HomeScreenProps) => (
    <>
        <HeroSection points={points} wasteKinds={catalog?.waste_kinds ?? []} />
        <MetricsSection stats={stats} />
        <WasteKindsSection wasteKinds={catalog?.waste_kinds ?? []} />
        <EcoProblemsSection problemKinds={catalog?.eco_problem_kinds ?? []} />
        <HowItWorksSection />
        <BusinessCtaSection />
    </>
);
