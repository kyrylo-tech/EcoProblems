"use client";

import type { FC, ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle, Trash01, XClose } from "@untitledui/icons";
import { Heading as AriaHeading } from "react-aria-components";
import { Dialog, Modal, ModalOverlay } from "@/components/application/modals/modal";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import { TextArea } from "@/components/base/textarea/textarea";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { errorMessage } from "@/lib/admin-api";
import type { Page, PointStatus, PointType } from "@/lib/types";
import { cx } from "@/utils/cx";

// --- Labels & badges ------------------------------------------------------------------------------

export const STATUS_LABELS: Record<PointStatus, string> = {
    pending: "На модерації",
    approved: "Схвалено",
    rejected: "Відхилено",
};

const STATUS_COLORS = { pending: "warning", approved: "success", rejected: "error" } as const;

export const StatusBadge = ({ status, isHidden }: { status: PointStatus; isHidden?: boolean }) => (
    <span className="inline-flex flex-wrap gap-1">
        <Badge type="pill-color" size="sm" color={STATUS_COLORS[status]}>
            {STATUS_LABELS[status]}
        </Badge>
        {isHidden && (
            <Badge type="pill-color" size="sm" color="gray">
                Приховано
            </Badge>
        )}
    </span>
);

export const TYPE_LABELS: Record<PointType, string> = {
    collection: "Пункт прийому",
    eco_problem: "Екопроблема",
};

export const TypeBadge = ({ type }: { type: PointType }) => (
    <Badge type="color" size="sm" color={type === "collection" ? "brand" : "orange"}>
        {TYPE_LABELS[type]}
    </Badge>
);

const dateTimeFormat = new Intl.DateTimeFormat("uk-UA", { dateStyle: "medium", timeStyle: "short" });

export const formatDateTime = (value: string | null | undefined) => (value ? dateTimeFormat.format(new Date(value)) : "—");

// --- Paged remote list ----------------------------------------------------------------------------

export const PAGE_SIZE = 20;

/**
 * Loads one page of a list endpoint and reloads it on filter / page changes.
 * The page resets to 1 whenever the filters change.
 */
export function usePagedList<T, F>(filters: F, load: (filters: F, offset: number, limit: number) => Promise<Page<T>>) {
    const filterKey = JSON.stringify(filters);
    const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
    const page = pageState.key === filterKey ? pageState.page : 1;

    const [data, setData] = useState<Page<T> | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);
        load(JSON.parse(filterKey) as F, (page - 1) * PAGE_SIZE, PAGE_SIZE)
            .then((result) => {
                if (cancelled) return;
                // The last item of the last page was removed: step back
                if (result.items.length === 0 && page > 1) setPageState({ key: filterKey, page: page - 1 });
                setData(result);
                setError(null);
            })
            .catch((err: unknown) => !cancelled && setError(errorMessage(err)))
            .finally(() => !cancelled && setIsLoading(false));
        return () => {
            cancelled = true;
        };
        // `load` is a stable module-level function in every caller
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filterKey, page, version]);

    const reload = useCallback(() => setVersion((v) => v + 1), []);
    const setPage = useCallback((next: number) => setPageState({ key: filterKey, page: next }), [filterKey]);
    const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

    return { items: data?.items ?? [], total: data?.total ?? 0, page, totalPages, setPage, isLoading, error, reload };
}

/** Runs a mutation, tracks which row is busy and turns errors into a message. */
export function useAction(onDone: () => void) {
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

    const run = useCallback(
        async (key: string, action: () => Promise<unknown>, success: string) => {
            setBusyKey(key);
            setNotice(null);
            try {
                await action();
                setNotice({ tone: "success", text: success });
                onDone();
                return true;
            } catch (err) {
                setNotice({ tone: "error", text: errorMessage(err) });
                return false;
            } finally {
                setBusyKey(null);
            }
        },
        [onDone],
    );

    return { run, busyKey, notice, clearNotice: () => setNotice(null) };
}

// --- Feedback -------------------------------------------------------------------------------------

export const InlineAlert = ({ tone, children, onClose }: { tone: "success" | "error"; children: ReactNode; onClose?: () => void }) => (
    <div
        role={tone === "error" ? "alert" : "status"}
        className={cx(
            "flex items-start gap-3 rounded-xl p-4 ring-1 ring-inset",
            tone === "error" ? "bg-error-primary ring-error_subtle" : "bg-success-primary ring-secondary",
        )}
    >
        <FeaturedIcon icon={tone === "error" ? AlertCircle : CheckCircle} size="sm" color={tone === "error" ? "error" : "success"} theme="outline" />
        <p className={cx("flex-1 pt-0.5 text-sm font-medium", tone === "error" ? "text-error-primary" : "text-success-primary")}>{children}</p>
        {onClose && <CloseButton size="sm" label="Закрити" onClick={onClose} />}
    </div>
);

// --- Pagination (Untitled UI `PaginationCardMinimal`, Ukrainian) -----------------------------------

export const ListPagination = ({ page, totalPages, total, onPageChange }: { page: number; totalPages: number; total: number; onPageChange: (page: number) => void }) => (
    <nav aria-label="Сторінки" className="flex items-center justify-between gap-3 border-t border-secondary px-4 py-3 md:px-6 md:pt-3 md:pb-4">
        <Button color="secondary" size="sm" iconLeading={ArrowLeft} isDisabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <span className="max-sm:hidden">Попередня</span>
        </Button>
        <span className="text-sm text-fg-secondary">
            Сторінка <span className="font-medium">{page}</span> з <span className="font-medium">{totalPages}</span>
            <span className="text-tertiary max-sm:hidden"> · усього {total}</span>
        </span>
        <Button color="secondary" size="sm" iconTrailing={ArrowRight} isDisabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
            <span className="max-sm:hidden">Наступна</span>
        </Button>
    </nav>
);

// --- Modals (Untitled UI `destructive-stacked-left-aligned-modal`, controlled) ----------------------

interface ConfirmModalProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    title: string;
    description: ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
    isLoading?: boolean;
    tone?: "error" | "warning";
    icon?: FC<{ className?: string }>;
}

export const ConfirmModal = ({ isOpen, onOpenChange, title, description, confirmLabel, onConfirm, isLoading, tone = "error", icon = Trash01 }: ConfirmModalProps) => (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={!isLoading}>
        <Modal className="sm:max-w-100">
            <Dialog>
                <CloseButton theme="light" size="sm" label="Закрити" className="absolute top-3 right-3 sm:top-4 sm:right-4" onClick={() => onOpenChange(false)} />
                <div className="flex flex-col gap-4 px-4 pt-5 sm:px-6 sm:pt-6">
                    <div className="relative w-max">
                        <FeaturedIcon color={tone} size="md" theme="modern" icon={icon} />
                    </div>
                    <div className="z-10 flex flex-col gap-0.5">
                        <AriaHeading slot="title" className="text-md font-semibold text-primary">
                            {title}
                        </AriaHeading>
                        <div className="text-sm text-tertiary">{description}</div>
                    </div>
                </div>
                <div className="z-10 flex flex-1 flex-col-reverse gap-3 p-4 pt-6 *:grow sm:grid sm:grid-cols-2 sm:px-6 sm:pt-8 sm:pb-6">
                    <Button color="secondary" size="md" isDisabled={isLoading} onClick={() => onOpenChange(false)}>
                        Скасувати
                    </Button>
                    <Button color={tone === "error" ? "primary-destructive" : "primary"} size="md" isLoading={isLoading} onClick={onConfirm}>
                        {confirmLabel}
                    </Button>
                </div>
            </Dialog>
        </Modal>
    </ModalOverlay>
);

const QUICK_REASONS = ["Дублікат існуючої точки", "Неточна адреса або координати", "Фото не відповідає опису", "Спам або реклама"];

interface RejectModalProps {
    pointTitle: string | null;
    onOpenChange: (isOpen: boolean) => void;
    onConfirm: (reason: string) => void;
    isLoading?: boolean;
}

/** Reject with a reason the author will see. Open while `pointTitle` is set. */
export const RejectModal = ({ pointTitle, onOpenChange, onConfirm, isLoading }: RejectModalProps) => {
    const [reason, setReason] = useState("");
    const [touched, setTouched] = useState(false);
    const trimmed = reason.trim();
    const isInvalid = touched && (trimmed.length < 3 || trimmed.length > 500);

    const close = (open: boolean) => {
        if (!open) {
            setReason("");
            setTouched(false);
        }
        onOpenChange(open);
    };

    return (
        <ModalOverlay isOpen={pointTitle !== null} onOpenChange={close} isDismissable={!isLoading}>
            <Modal className="sm:max-w-120">
                <Dialog>
                    <CloseButton theme="light" size="sm" label="Закрити" className="absolute top-3 right-3 sm:top-4 sm:right-4" onClick={() => close(false)} />
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            setTouched(true);
                            if (trimmed.length >= 3 && trimmed.length <= 500) onConfirm(trimmed);
                        }}
                    >
                        <div className="flex flex-col gap-4 px-4 pt-5 sm:px-6 sm:pt-6">
                            <div className="relative w-max">
                                <FeaturedIcon color="error" size="md" theme="modern" icon={XClose} />
                            </div>
                            <div className="flex flex-col gap-0.5">
                                <AriaHeading slot="title" className="text-md font-semibold text-primary">
                                    Відхилити «{pointTitle}»
                                </AriaHeading>
                                <p className="text-sm text-tertiary">Автор побачить причину й зможе виправити точку — тоді вона знову потрапить на модерацію.</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {QUICK_REASONS.map((quick) => (
                                    <Button key={quick} type="button" color="secondary" size="xs" onClick={() => setReason(quick)}>
                                        {quick}
                                    </Button>
                                ))}
                            </div>
                            <TextArea
                                isRequired
                                label="Причина"
                                placeholder="Наприклад: на фото інший об'єкт, уточніть адресу"
                                rows={4}
                                value={reason}
                                onChange={setReason}
                                onBlur={() => setTouched(true)}
                                isInvalid={isInvalid}
                                hint={isInvalid ? "Від 3 до 500 символів" : `${trimmed.length}/500`}
                            />
                        </div>
                        <div className="flex flex-1 flex-col-reverse gap-3 p-4 pt-6 *:grow sm:grid sm:grid-cols-2 sm:px-6 sm:pt-8 sm:pb-6">
                            <Button type="button" color="secondary" size="md" isDisabled={isLoading} onClick={() => close(false)}>
                                Скасувати
                            </Button>
                            <Button type="submit" color="primary-destructive" size="md" isLoading={isLoading}>
                                Відхилити
                            </Button>
                        </div>
                    </form>
                </Dialog>
            </Modal>
        </ModalOverlay>
    );
};
