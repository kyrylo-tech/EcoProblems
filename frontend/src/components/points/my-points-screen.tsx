"use client";

import { useEffect, useState } from "react";
import { MarkerPin01, Plus, SearchLg, Trash01 } from "@untitledui/icons";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Table, TableCard } from "@/components/application/table/table";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { ButtonUtility } from "@/components/base/buttons/button-utility";
import { PointDetailsSlideout } from "@/components/admin/point-details-slideout";
import { ConfirmModal, InlineAlert, ListPagination, StatusBadge, TypeBadge, formatDateTime, useAction, usePagedList } from "@/components/admin/shared";
import { ADD_POINT_HREF } from "@/components/marketing/header-navigation/header";
import { myPointsApi } from "@/lib/admin-api";
import { formatAddress } from "@/lib/format";
import type { Catalog, OwnPoint, PointStatus } from "@/lib/types";

type StatusFilter = PointStatus | "all";

const loadMine = (f: { status: StatusFilter }, offset: number, limit: number) =>
    myPointsApi.list({ status: f.status === "all" ? undefined : f.status, limit, offset });

/** The signed-in user's own points with their moderation status (GET /api/points/mine). */
export const MyPointsScreen = ({ catalog }: { catalog: Catalog | null }) => {
    const [status, setStatus] = useState<StatusFilter>("all");
    const list = usePagedList<OwnPoint, { status: StatusFilter }>({ status }, loadMine);
    const { run, busyKey, notice, clearNotice } = useAction(list.reload);
    const [selected, setSelected] = useState<OwnPoint | null>(null);
    const [deleting, setDeleting] = useState<OwnPoint | null>(null);

    useEffect(() => {
        if (selected) setSelected((current) => list.items.find((p) => p.id === current?.id) ?? current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [list.items]);

    const remove = async () => {
        if (!deleting) return;
        const ok = await run(`delete-${deleting.id}`, () => myPointsApi.remove(deleting.id), `«${deleting.title}» видалено`);
        if (ok) {
            setDeleting(null);
            setSelected(null);
        }
    };

    return (
        <section className="bg-primary py-8 md:py-12">
            <div className="mx-auto flex w-full max-w-container flex-col gap-6 px-4 md:px-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">Мої точки</h1>
                        <p className="text-md text-tertiary">Точки, які ви додали, та їхній статус модерації. Відхилену точку можна виправити або видалити.</p>
                    </div>
                    <Button iconLeading={Plus} href={ADD_POINT_HREF} className="shrink-0">
                        Додати точку
                    </Button>
                </div>

                <ButtonGroup size="sm" aria-label="Статус" selectedKeys={[status]} disallowEmptySelection onSelectionChange={(keys) => setStatus([...keys][0] as StatusFilter)} className="max-w-full overflow-x-auto">
                    <ButtonGroupItem id="all">Усі</ButtonGroupItem>
                    <ButtonGroupItem id="pending">На модерації</ButtonGroupItem>
                    <ButtonGroupItem id="approved">Схвалені</ButtonGroupItem>
                    <ButtonGroupItem id="rejected">Відхилені</ButtonGroupItem>
                </ButtonGroup>

                {notice && (
                    <InlineAlert tone={notice.tone} onClose={clearNotice}>
                        {notice.text}
                    </InlineAlert>
                )}
                {list.error && <InlineAlert tone="error">{list.error}</InlineAlert>}

                <TableCard.Root>
                    <TableCard.Header title="Додані точки" badge={`${list.total}`} description="Натисніть на рядок, щоб переглянути точку." />
                    <Table aria-label="Мої точки" onRowAction={(key) => setSelected(list.items.find((p) => p.id === Number(key)) ?? null)}>
                        <Table.Header>
                            <Table.Head id="point" label="Точка" isRowHeader className="w-full min-w-64" />
                            <Table.Head id="type" label="Тип" />
                            <Table.Head id="status" label="Статус" />
                            <Table.Head id="created" label="Додано" className="max-md:hidden" />
                            <Table.Head id="actions" />
                        </Table.Header>
                        <Table.Body
                            items={list.items}
                            renderEmptyState={() => (
                                <EmptyState size="sm" className="py-12">
                                    <EmptyState.Header pattern="none">
                                        <EmptyState.FeaturedIcon icon={list.isLoading ? SearchLg : MarkerPin01} color="gray" />
                                    </EmptyState.Header>
                                    <EmptyState.Content className="mb-0">
                                        <EmptyState.Title>{list.isLoading ? "Завантаження…" : "Тут поки порожньо"}</EmptyState.Title>
                                        {!list.isLoading && (
                                            <EmptyState.Description>
                                                {status === "all" ? "Додайте пункт прийому або повідомте про екопроблему." : "Точок із таким статусом немає."}
                                            </EmptyState.Description>
                                        )}
                                    </EmptyState.Content>
                                    {!list.isLoading && status === "all" && (
                                        <EmptyState.Footer className="mt-6">
                                            <Button size="md" iconLeading={Plus} href={ADD_POINT_HREF}>
                                                Додати точку
                                            </Button>
                                        </EmptyState.Footer>
                                    )}
                                </EmptyState>
                            )}
                        >
                            {(point) => (
                                <Table.Row id={point.id} className="cursor-pointer">
                                    <Table.Cell>
                                        <p className="truncate text-sm font-medium text-primary">{point.title}</p>
                                        <p className="truncate text-sm text-tertiary">{formatAddress(point.street, point.city) || "—"}</p>
                                        {point.status === "rejected" && point.rejection_reason && (
                                            <p className="mt-1 line-clamp-2 text-sm text-error-primary">Причина: {point.rejection_reason}</p>
                                        )}
                                    </Table.Cell>
                                    <Table.Cell>
                                        <TypeBadge type={point.type} />
                                    </Table.Cell>
                                    <Table.Cell>
                                        <StatusBadge status={point.status} isHidden={point.is_hidden} />
                                    </Table.Cell>
                                    <Table.Cell className="whitespace-nowrap max-md:hidden">{formatDateTime(point.created_at)}</Table.Cell>
                                    <Table.Cell>
                                        <div className="flex justify-end">
                                            <ButtonUtility color="tertiary" size="xs" icon={Trash01} tooltip="Видалити" onClick={() => setDeleting(point)} />
                                        </div>
                                    </Table.Cell>
                                </Table.Row>
                            )}
                        </Table.Body>
                    </Table>
                    {list.total > 0 && <ListPagination page={list.page} totalPages={list.totalPages} total={list.total} onPageChange={list.setPage} />}
                </TableCard.Root>
            </div>

            <PointDetailsSlideout
                point={selected}
                catalog={catalog}
                onClose={() => setSelected(null)}
                actions={
                    selected && (
                        <Button color="secondary-destructive" size="sm" iconLeading={Trash01} onClick={() => setDeleting(selected)}>
                            Видалити точку
                        </Button>
                    )
                }
            />

            <ConfirmModal
                isOpen={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Видалити точку?"
                description={`«${deleting?.title}» буде видалено разом із фото та коментарями. Цю дію не можна скасувати.`}
                confirmLabel="Видалити"
                isLoading={busyKey?.startsWith("delete-")}
                onConfirm={remove}
            />
        </section>
    );
};
