import type { Metadata } from "next";
import { connection } from "next/server";
import { AboutScreen } from "@/components/project/about-screen";
import { fetchBackend } from "@/lib/server-api";
import type { Page, PointSummary } from "@/lib/types";

export const metadata: Metadata = {
    title: "Про проєкт",
    description: "Eco Guard — відкрита карта пунктів прийому вторсировини та екологічних проблем України. Створено в рамках проєкту у ЛНУ імені Івана Франка.",
};

export default async function AboutPage() {
    await connection(); // the background map shows live points
    const points = await fetchBackend<Page<PointSummary>>("/points?limit=500");
    return <AboutScreen points={points?.items ?? []} />;
}
