import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { PointForm } from "@/components/points/point-form";
import { fetchBackendAsUser, getCurrentUser } from "@/lib/current-user";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog, OwnPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Редагувати точку", robots: { index: false, follow: false } };

export default async function EditPointPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!/^\d+$/.test(id)) notFound();

    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=/points/${id}/edit`);

    const [point, catalog] = await Promise.all([fetchBackendAsUser<OwnPoint>(`/points/${id}`), fetchBackend<Catalog>("/catalog")]);
    if (!point) notFound();

    const isAdmin = user.role === "admin";
    if (!isAdmin && point.author.id !== user.id) redirect(`/points/${id}`);

    return (
        <div className="bg-secondary py-10 md:py-14">
            <div className="mx-auto w-full max-w-3xl px-4 md:px-8">
                <Button color="link-gray" size="sm" iconLeading={<ArrowLeft data-icon />} href={`/points/${point.id}`}>
                    До точки
                </Button>
                <div className="mt-4 mb-8">
                    <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">Редагувати точку</h1>
                    <p className="mt-2 text-md text-tertiary">«{point.title}»</p>
                    {point.status === "rejected" && point.rejection_reason && (
                        <p className="mt-3 rounded-xl bg-error-primary p-4 text-sm text-error-primary ring-1 ring-error_subtle ring-inset">
                            Причина відхилення: {point.rejection_reason}. Виправте точку й збережіть — вона знову піде на перевірку.
                        </p>
                    )}
                </div>
                <PointForm catalog={catalog} isAuthenticated point={point} isAdmin={isAdmin} />
            </div>
        </div>
    );
}
