import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyPointsScreen } from "@/components/points/my-points-screen";
import { getCurrentUser } from "@/lib/current-user";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog } from "@/lib/types";

export const metadata: Metadata = {
    title: "Мої точки",
    robots: { index: false, follow: false },
};

export default async function MyPointsPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/points/mine");

    const catalog = await fetchBackend<Catalog>("/catalog");
    return <MyPointsScreen catalog={catalog} />;
}
