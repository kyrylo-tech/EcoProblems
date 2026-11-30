"use client";

import { useState } from "react";
import { Edit01, ShieldTick, Trash01 } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { ConfirmModal, InlineAlert } from "@/components/admin/shared";
import { errorMessage, myPointsApi } from "@/lib/admin-api";

/** Edit / delete for the point's author and admins (PATCH via the edit page, DELETE /points/{id}). */
export const PointOwnerActions = ({ pointId, title, isAdmin }: { pointId: number; title: string; isAdmin: boolean }) => {
    const router = useRouter();
    const [isConfirming, setIsConfirming] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const remove = async () => {
        setIsDeleting(true);
        setError(null);
        try {
            await myPointsApi.remove(pointId);
            router.push(isAdmin ? "/admin" : "/points/mine");
            router.refresh();
        } catch (err) {
            setError(errorMessage(err));
            setIsDeleting(false);
            setIsConfirming(false);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-3">
                <Button color="secondary" iconLeading={Edit01} href={`/points/${pointId}/edit`}>
                    Редагувати
                </Button>
                {isAdmin && (
                    <Button color="secondary" iconLeading={ShieldTick} href="/admin">
                        До модерації
                    </Button>
                )}
                <Button color="secondary-destructive" iconLeading={Trash01} onClick={() => setIsConfirming(true)}>
                    Видалити
                </Button>
            </div>
            {error && <InlineAlert tone="error">{error}</InlineAlert>}

            <ConfirmModal
                isOpen={isConfirming}
                onOpenChange={setIsConfirming}
                title="Видалити точку?"
                description={`«${title}» буде видалено разом із фото та коментарями. Цю дію не можна скасувати.`}
                confirmLabel="Видалити"
                isLoading={isDeleting}
                onConfirm={remove}
            />
        </div>
    );
};
