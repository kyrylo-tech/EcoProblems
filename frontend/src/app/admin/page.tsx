import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminScreen } from "@/components/admin/admin-screen";
import { getCurrentUser } from "@/lib/current-user";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog } from "@/lib/types";

export const metadata: Metadata = {
    title: "Адмін-панель",
    robots: { index: false, follow: false },
};

export default async function AdminPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/admin");
    // Non-admins don't learn that the page exists
    if (user.role !== "admin") redirect("/");

    const catalog = await fetchBackend<Catalog>("/catalog");
    return <AdminScreen user={user} catalog={catalog} />;
}
