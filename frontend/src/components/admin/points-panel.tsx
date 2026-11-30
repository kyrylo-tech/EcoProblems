"use client";

import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, SearchLg, Trash01, XClose } from "@untitledui/icons";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Table, TableCard } from "@/components/application/table/table";
import { Badge } from "@/components/base/badges/badges";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { Input } from "@/components/base/input/input";
import { Select } from "@/components/base/select/select";
import { adminApi } from "@/lib/admin-api";
import { formatAddress } from "@/lib/format";
import type { AdminPoint, Catalog, PointStatus, PointType } from "@/lib/types";
import { PointDetailsSlideout } from "./point-details-slideout";
import { ConfirmModal, InlineAlert, ListPagination, RejectModal, StatusBadge, TypeBadge, formatDateTime, useAction, usePagedList } from "./shared";

type StatusFilter = PointStatus | "all";
type Filters = { status: StatusFilter; type: PointType | "all"; visibility: "all" | "visible" | "hidden"; q: string };

const loadPoints = (f: Filters, offset: number, limit: number) =>
    adminApi.points({
        status: f.status === "all" ? undefined : f.status,
        type: f.type === "all" ? undefined : f.type,
        is_hidden: f.visibility === "all" ? undefined : f.visibility === "hidden",
        q: f.q || undefined,
        limit,
        offset,
    });

function useDebounced<T>(value: T, delay = 300): T {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return debounced;
}

const STATUS_TABS: { id: StatusFilter; label: string }[] = [
    { id: "pending", label: "На модерації" },
    { id: "approved", label: "Схвалені" },
    { id: "rejected", label: "Відхилені" },
    { id: "all", label: "Усі" },
];

interface PointsPanelProps {
    catalog: Catalog | null;
    /** Called after any change so the page can refresh counters. */
    onChanged: () => void;
}

export const PointsPanel = ({ catalog, onChanged }: PointsPanelProps) => {
    const [status, setStatus] = useState<StatusFilter>("pending");
    const [type, setType] = useState<Filters["type"]>("all");
    const [visibility, setVisibility] = useState<Filters["visibility"]>("all");
    const [search, setSearch] = useState("");
    const q = useDebounced(search.trim());

    const list = usePagedList<AdminPoint, Filters>({ status, type, visibility, q }, loadPoints);
    const { run, busyKey, notice, clearNotice } = useAction(() => {
        list.reload();
        onChanged();
    });

    const [selected, setSelected] = useState<AdminPoint | null>(null);
    const [rejecting, setRejecting] = useState<AdminPoint | null>(null);
    const [deleting, setDeleting] = useState<AdminPoint | null>(null);

    // Keep the open slideout in sync with fresh data after an action
    useEffect(() => {
        if (selected) setSelected((current) => list.items.find((p) => p.id === current?.id) ?? current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [list.items]);

    const approve = (point: AdminPoint) => run(`approve-${point.id}`, () => adminApi.approvePoint(point.id), `«${point.title}» схвалено`);
    const toggleHidden = (point: AdminPoint) =>
        run(
            `hide-${point.id}`,
            () => (point.is_hidden ? adminApi.unhidePoint(point.id) : adminApi.hidePoint(point.id)),
            point.is_hidden ? `«${point.title}» знову видно на карті` : `«${point.title}» приховано`,
        );
    const reject = async (reason: string) => {
        if (!rejecting) return;
        const ok = await run(`reject-${rejecting.id}`, () => adminApi.rejectPoint(rejecting.id, reason), `«${rejecting.title}» відхилено`);
        if (ok) setRejecting(null);
    };
    const remove = async () => {
        if (!deleting) return;
        const ok = await run(`delete-${deleting.id}`, () => adminApi.deletePoint(deleting.id), `«${deleting.title}» видалено`);
        if (ok) {
            setDeleting(null);
            setSelected(null);
        }
    };

    const moderationButtons = (point: AdminPoint) => (
        <>
            <Button color="tertiary-destructive" size="sm" iconLeading={Trash01} onClick={() => setDeleting(point)}>
                Видалити
            </Button>
            <Button color="secondary" size="sm" iconLeading={point.is_hidden ? Eye : EyeOff} isLoading={busyKey === `hide-${point.id}`} onClick={() => toggleHidden(point)}>
                {point.is_hidden ? "Показати" : "Приховати"}
            </Button>
            {point.status !== "rejected" && (
                <Button color="secondary-destructive" size="sm" iconLeading={XClose} onClick={() => setRejecting(point)}>
                    Відхилити
                </Button>
            )}
            {point.status !== "approved" && (
                <Button size="sm" iconLeading={Check} isLoading={busyKey === `approve-${point.id}`} onClick={() => approve(point)}>
                    Схвалити
                </Button>
            )}
        </>
    );

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <ButtonGroup size="sm"
                    aria-label="Статус"
                    selectedKeys={[status]}
                    disallowEmptySelection
                    onSelectionChange={(keys) => setStatus([...keys][0] as StatusFilter)}
                    className="max-w-full overflow-x-auto"
                >
                    {STATUS_TABS.map((tab) => (
                        <ButtonGroupItem key={tab.id} id={tab.id}>
                            {tab.label}
                        </ButtonGroupItem>
                    ))}
                </ButtonGroup>

                <div className="flex flex-col gap-3 sm:flex-row">
                    <Select
                        aria-label="Тип"
                        size="sm"
                        className="sm:w-44"
                        value={type}
                        onChange={(value) => setType(value as Filters["type"])}
                        items={[
                            { id: "all", label: "Усі типи" },
                            { id: "collection", label: "Пункти прийому" },
                            { id: "eco_problem", label: "Екопроблеми" },
                        ]}
                    >
                        {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
                    </Select>
                    <Select
                        aria-label="Видимість"
                        size="sm"
                        className="sm:w-40"
                        value={visibility}
                        onChange={(value) => setVisibility(value as Filters["visibility"])}
                        items={[
                            { id: "all", label: "Будь-яка видимість" },
                            { id: "visible", label: "Видимі" },
                            { id: "hidden", label: "Приховані" },
                        ]}
                    >
                        {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
                    </Select>
                    <Input size="sm" icon={SearchLg} aria-label="Пошук" placeholder="Назва, місто, вулиця" value={search} onChange={setSearch} className="sm:w-60" />
                </div>
            </div>

            {notice && (
                <InlineAlert tone={notice.tone} onClose={clearNotice}>
                    {notice.text}
                </InlineAlert>
            )}
            {list.error && <InlineAlert tone="error">{list.error}</InlineAlert>}

            <TableCard.Root>
                <TableCard.Header
                    title="Точки"
                    badge={`${list.total}`}
                    description={status === "pending" ? "Нові та відредаговані точки чекають на перевірку — від найстаріших." : "Натисніть на рядок, щоб переглянути точку повністю."}
                />
                <Table aria-label="Точки" onRowAction={(key) => setSelected(list.items.find((p) => p.id === Number(key)) ?? null)}>
                    <Table.Header>
                        <Table.Head id="point" label="Точка" isRowHeader className="w-full min-w-64" />
                        <Table.Head id="type" label="Тип" />
                        <Table.Head id="status" label="Статус" />
                        <Table.Head id="author" label="Автор" className="max-md:hidden" />
                        <Table.Head id="created" label="Додано" className="max-lg:hidden" />
                        <Table.Head id="actions" />
                    </Table.Header>
                    <Table.Body
                        items={list.items}
                        renderEmptyState={() => (
                            <EmptyState size="sm" className="py-12">
                                <EmptyState.Header pattern="none">
                                    <EmptyState.FeaturedIcon icon={list.isLoading ? SearchLg : Check} color="gray" />
                                </EmptyState.Header>
                                <EmptyState.Content className="mb-0">
                                    <EmptyState.Title>{list.isLoading ? "Завантаження…" : status === "pending" ? "Черга модерації порожня" : "Нічого не знайдено"}</EmptyState.Title>
                                    {!list.isLoading && <EmptyState.Description>Спробуйте інші фільтри або пошук.</EmptyState.Description>}
                                </EmptyState.Content>
                            </EmptyState>
                        )}
                    >
                        {(point) => (
                            <Table.Row id={point.id} className="cursor-pointer">
                                <Table.Cell>
                                    <div className="flex items-center gap-3">
                                        {point.cover_photo_url ? (
                                            <img src={point.cover_photo_url} alt="" className="size-10 shrink-0 rounded-md object-cover ring-1 ring-secondary" />
                                        ) : (
                                            <span className="size-10 shrink-0 rounded-md bg-secondary ring-1 ring-secondary" />
                                        )}
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-primary">{point.title}</p>
                                            <p className="truncate text-sm text-tertiary">{formatAddress(point.street, point.city) || "—"}</p>
                                        </div>
                                    </div>
                                </Table.Cell>
                                <Table.Cell>
                                    <TypeBadge type={point.type} />
                                </Table.Cell>
                                <Table.Cell>
                                    <StatusBadge status={point.status} isHidden={point.is_hidden} />
                                </Table.Cell>
                                <Table.Cell className="max-md:hidden">
                                    <p className="text-sm whitespace-nowrap text-primary">
                                        {point.author.first_name} {point.author.last_name}
                                    </p>
                                    <p className="text-sm text-tertiary">{point.author.email}</p>
                                </Table.Cell>
                                <Table.Cell className="whitespace-nowrap max-lg:hidden">{formatDateTime(point.created_at)}</Table.Cell>
                                <Table.Cell>
                                    <div className="flex items-center justify-end gap-2">
                                        {point.status !== "approved" && (
                                            <Button size="sm" color="secondary" iconLeading={Check} isLoading={busyKey === `approve-${point.id}`} onClick={() => approve(point)}>
                                                <span className="max-xl:hidden">Схвалити</span>
                                            </Button>
                                        )}
                                        <Dropdown.Root>
                                            <Dropdown.DotsButton aria-label={`Дії з «${point.title}»`} />
                                            <Dropdown.Popover className="w-min">
                                                <Dropdown.Menu aria-label="Дії">
                                                    <Dropdown.Item id="view" icon={SearchLg} onAction={() => setSelected(point)}>
                                                        <span className="pr-4">Переглянути</span>
                                                    </Dropdown.Item>
                                                    {point.status !== "approved" ? (
                                                        <Dropdown.Item id="approve" icon={Check} onAction={() => approve(point)}>
                                                            <span className="pr-4">Схвалити</span>
                                                        </Dropdown.Item>
                                                    ) : null}
                                                    {point.status !== "rejected" ? (
                                                        <Dropdown.Item id="reject" icon={XClose} onAction={() => setRejecting(point)}>
                                                            <span className="pr-4">Відхилити</span>
                                                        </Dropdown.Item>
                                                    ) : null}
                                                    <Dropdown.Item id="hide" icon={point.is_hidden ? Eye : EyeOff} onAction={() => toggleHidden(point)}>
                                                        <span className="pr-4">{point.is_hidden ? "Показати на карті" : "Приховати"}</span>
                                                    </Dropdown.Item>
                                                    <Dropdown.Separator />
                                                    <Dropdown.Item id="delete" icon={Trash01} onAction={() => setDeleting(point)}>
                                                        <span className="pr-4 text-error-primary">Видалити</span>
                                                    </Dropdown.Item>
                                                </Dropdown.Menu>
                                            </Dropdown.Popover>
                                        </Dropdown.Root>
                                    </div>
                                </Table.Cell>
                            </Table.Row>
                        )}
                    </Table.Body>
                </Table>
                {list.total > 0 && <ListPagination page={list.page} totalPages={list.totalPages} total={list.total} onPageChange={list.setPage} />}
            </TableCard.Root>

            <PointDetailsSlideout point={selected} catalog={catalog} onClose={() => setSelected(null)} actions={selected && moderationButtons(selected)} />

            <RejectModal pointTitle={rejecting?.title ?? null} onOpenChange={(open) => !open && setRejecting(null)} onConfirm={reject} isLoading={busyKey?.startsWith("reject-")} />

            <ConfirmModal
                isOpen={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Видалити точку?"
                description={
                    <>
                        «{deleting?.title}» буде видалено разом із фото та коментарями. Цю дію не можна скасувати.
                        {deleting?.status === "approved" && (
                            <span className="mt-2 block">
                                Якщо точку треба лише прибрати з карти — краще{" "}
                                <Badge size="sm" type="pill-color" color="gray">
                                    Приховати
                                </Badge>
                                .
                            </span>
                        )}
                    </>
                }
                confirmLabel="Видалити"
                isLoading={busyKey?.startsWith("delete-")}
                onConfirm={remove}
            />
        </div>
    );
};
