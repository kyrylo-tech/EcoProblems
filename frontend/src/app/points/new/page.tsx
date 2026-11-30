import type { Metadata } from "next";
import { PointForm } from "@/components/points/point-form";
import { getCurrentUser } from "@/lib/current-user";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog } from "@/lib/types";

export const metadata: Metadata = { title: "Додати точку" };

export default async function NewPointPage() {
    const [user, catalog] = await Promise.all([getCurrentUser(), fetchBackend<Catalog>("/catalog")]);

    return (
        <div className="bg-secondary py-10 md:py-14">
            <div className="mx-auto w-full max-w-3xl px-4 md:px-8">
                <div className="mb-8">
                    <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">Додати точку</h1>
                    <p className="mt-2 text-md text-tertiary">
                        Повідомте про екологічну проблему або додайте пункт прийому вторсировини. Після перевірки модератором точка з’явиться на карті.
                    </p>
                </div>
                <PointForm catalog={catalog} isAuthenticated={Boolean(user)} isAdmin={user?.role === "admin"} />
            </div>
        </div>
    );
}
