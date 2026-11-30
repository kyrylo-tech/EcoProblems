"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, MessageChatSquare, Trash01 } from "@untitledui/icons";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Avatar } from "@/components/base/avatar/avatar";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ButtonUtility } from "@/components/base/buttons/button-utility";
import { TextArea } from "@/components/base/textarea/textarea";
import { ConfirmModal, InlineAlert, formatDateTime } from "@/components/admin/shared";
import { adminApi, commentsApi, errorMessage } from "@/lib/admin-api";
import type { PointComment, User } from "@/lib/types";

const PAGE = 20;

interface PointCommentsProps {
    pointId: number;
    /** Comments can be added only to published (approved, not hidden) points. */
    isPublic: boolean;
    user: Pick<User, "id" | "role"> | null;
}

/** GET/POST /points/{id}/comments, DELETE /comments/{id}; admins also hide/unhide. */
export const PointComments = ({ pointId, isPublic, user }: PointCommentsProps) => {
    const isAdmin = user?.role === "admin";
    const [items, setItems] = useState<PointComment[]>([]);
    const [total, setTotal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [text, setText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const [busyId, setBusyId] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<PointComment | null>(null);

    const load = useCallback(
        async (offset: number) => {
            setIsLoading(true);
            try {
                const page = await commentsApi.list(pointId, { limit: PAGE, offset });
                setItems((current) => (offset === 0 ? page.items : [...current, ...page.items]));
                setTotal(page.total);
                setLoadError(null);
            } catch (err) {
                setLoadError(errorMessage(err));
            } finally {
                setIsLoading(false);
            }
        },
        [pointId],
    );

    useEffect(() => {
        void load(0);
    }, [load]);

    const send = async () => {
        const value = text.trim();
        if (!value) {
            setFormError("Напишіть коментар");
            return;
        }
        setIsSending(true);
        setFormError(null);
        try {
            const comment = await commentsApi.create(pointId, value);
            setItems((current) => [comment, ...current]);
            setTotal((n) => n + 1);
            setText("");
        } catch (err) {
            setFormError(errorMessage(err));
        } finally {
            setIsSending(false);
        }
    };

    const toggleHidden = async (comment: PointComment) => {
        setBusyId(comment.id);
        setActionError(null);
        try {
            const updated = comment.is_hidden ? await adminApi.unhideComment(comment.id) : await adminApi.hideComment(comment.id);
            setItems((current) => current.map((c) => (c.id === updated.id ? updated : c)));
        } catch (err) {
            setActionError(errorMessage(err));
        } finally {
            setBusyId(null);
        }
    };

    const remove = async () => {
        if (!deleting) return;
        setBusyId(deleting.id);
        setActionError(null);
        try {
            await commentsApi.remove(deleting.id);
            setItems((current) => current.filter((c) => c.id !== deleting.id));
            setTotal((n) => n - 1);
            setDeleting(null);
        } catch (err) {
            setActionError(errorMessage(err));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <section aria-labelledby="comments-title" className="rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary md:p-8">
            <div className="flex items-center gap-2">
                <h2 id="comments-title" className="text-lg font-semibold text-primary">
                    Коментарі
                </h2>
                <Badge type="pill-color" size="sm" color="gray">
                    {total}
                </Badge>
            </div>

            <div className="mt-5">
                {!isPublic ? (
                    <p className="rounded-lg bg-secondary p-3 text-sm text-tertiary">Коментувати можна після того, як точку схвалить модератор.</p>
                ) : user ? (
                    <form
                        className="flex flex-col gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void send();
                        }}
                    >
                        <TextArea
                            aria-label="Ваш коментар"
                            placeholder="Поділіться досвідом: що приймають, чи актуальна проблема, графік…"
                            rows={3}
                            value={text}
                            onChange={(value) => {
                                setText(value);
                                setFormError(null);
                            }}
                            isInvalid={Boolean(formError)}
                            hint={formError ?? `${text.trim().length}/2000`}
                        />
                        <Button type="submit" size="md" isLoading={isSending} isDisabled={text.trim().length > 2000} className="self-end">
                            Надіслати
                        </Button>
                    </form>
                ) : (
                    <p className="text-sm text-tertiary">
                        <Button color="link-color" size="sm" href={`/login?next=/points/${pointId}`}>
                            Увійдіть
                        </Button>
                        , щоб залишити коментар.
                    </p>
                )}
            </div>

            {actionError && (
                <div className="mt-4">
                    <InlineAlert tone="error" onClose={() => setActionError(null)}>
                        {actionError}
                    </InlineAlert>
                </div>
            )}
            {loadError && (
                <div className="mt-4">
                    <InlineAlert tone="error">{loadError}</InlineAlert>
                </div>
            )}

            {items.length === 0 && !isLoading && !loadError ? (
                <EmptyState size="sm" className="py-8">
                    <EmptyState.Header pattern="none">
                        <EmptyState.FeaturedIcon icon={MessageChatSquare} color="gray" />
                    </EmptyState.Header>
                    <EmptyState.Content className="mb-0">
                        <EmptyState.Title>Коментарів ще немає</EmptyState.Title>
                        {isPublic && <EmptyState.Description>Будьте першими, хто поділиться враженнями.</EmptyState.Description>}
                    </EmptyState.Content>
                </EmptyState>
            ) : (
                <ul className="mt-6 flex flex-col divide-y divide-border-secondary">
                    {items.map((comment) => {
                        const canDelete = Boolean(user && (isAdmin || user.id === comment.author.id));
                        const name = `${comment.author.first_name} ${comment.author.last_name}`;
                        return (
                            <li key={comment.id} className="flex gap-3 py-4 first:pt-0">
                                <Avatar size="md" initials={`${comment.author.first_name.charAt(0)}${comment.author.last_name.charAt(0)}`.toUpperCase()} alt={name} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span className="text-sm font-semibold text-primary">{name}</span>
                                        <span className="text-xs text-quaternary">{formatDateTime(comment.created_at)}</span>
                                        {comment.is_hidden && (
                                            <Badge type="pill-color" size="sm" color="gray">
                                                Приховано
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-1 text-md whitespace-pre-wrap text-tertiary">{comment.text}</p>
                                </div>
                                {(isAdmin || canDelete) && (
                                    <div className="flex shrink-0 items-start gap-1">
                                        {isAdmin && (
                                            <ButtonUtility
                                                color="tertiary"
                                                size="xs"
                                                icon={comment.is_hidden ? Eye : EyeOff}
                                                tooltip={comment.is_hidden ? "Показати" : "Приховати"}
                                                isDisabled={busyId === comment.id}
                                                onClick={() => toggleHidden(comment)}
                                            />
                                        )}
                                        {canDelete && <ButtonUtility color="tertiary" size="xs" icon={Trash01} tooltip="Видалити" onClick={() => setDeleting(comment)} />}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {items.length < total && (
                <Button color="secondary" size="md" isLoading={isLoading} onClick={() => load(items.length)} className="mt-4 w-full">
                    Показати ще
                </Button>
            )}

            <ConfirmModal
                isOpen={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Видалити коментар?"
                description="Коментар буде видалено назавжди."
                confirmLabel="Видалити"
                isLoading={busyId === deleting?.id}
                onConfirm={remove}
            />
        </section>
    );
};
