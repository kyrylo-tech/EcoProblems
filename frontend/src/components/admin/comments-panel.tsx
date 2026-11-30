"use client";

import { useState } from "react";
import { Eye, EyeOff, MessageChatSquare, Trash01 } from "@untitledui/icons";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Table, TableCard } from "@/components/application/table/table";
import { Badge } from "@/components/base/badges/badges";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { ButtonUtility } from "@/components/base/buttons/button-utility";
import { adminApi } from "@/lib/admin-api";
import type { PointComment } from "@/lib/types";
import { ConfirmModal, InlineAlert, ListPagination, formatDateTime, useAction, usePagedList } from "./shared";

type Visibility = "all" | "visible" | "hidden";

const loadComments = (f: { visibility: Visibility }, offset: number, limit: number) =>
    adminApi.comments({ is_hidden: f.visibility === "all" ? undefined : f.visibility === "hidden", limit, offset });

export const CommentsPanel = () => {
    const [visibility, setVisibility] = useState<Visibility>("all");
    const list = usePagedList<PointComment, { visibility: Visibility }>({ visibility }, loadComments);
    const { run, busyKey, notice, clearNotice } = useAction(list.reload);
    const [deleting, setDeleting] = useState<PointComment | null>(null);

    const toggleHidden = (comment: PointComment) =>
        run(
            `hide-${comment.id}`,
            () => (comment.is_hidden ? adminApi.unhideComment(comment.id) : adminApi.hideComment(comment.id)),
            comment.is_hidden ? "Коментар знову видно" : "Коментар приховано",
        );

    const remove = async () => {
        if (!deleting) return;
        const ok = await run(`delete-${deleting.id}`, () => adminApi.deleteComment(deleting.id), "Коментар видалено");
        if (ok) setDeleting(null);
    };

    return (
        <div className="flex flex-col gap-4">
            <ButtonGroup size="sm" aria-label="Видимість" selectedKeys={[visibility]} disallowEmptySelection onSelectionChange={(keys) => setVisibility([...keys][0] as Visibility)}>
                <ButtonGroupItem id="all">Усі</ButtonGroupItem>
                <ButtonGroupItem id="visible">Опубліковані</ButtonGroupItem>
                <ButtonGroupItem id="hidden">Приховані</ButtonGroupItem>
            </ButtonGroup>

            {notice && (
                <InlineAlert tone={notice.tone} onClose={clearNotice}>
                    {notice.text}
                </InlineAlert>
            )}
            {list.error && <InlineAlert tone="error">{list.error}</InlineAlert>}

            <TableCard.Root>
                <TableCard.Header title="Коментарі" badge={`${list.total}`} description="Коментарі публікуються одразу. Приховані бачать лише адміністратори." />
                <Table aria-label="Коментарі">
                    <Table.Header>
                        <Table.Head id="text" label="Коментар" isRowHeader className="w-full min-w-72" />
                        <Table.Head id="author" label="Автор" />
                        <Table.Head id="point" label="Точка" />
                        <Table.Head id="created" label="Дата" className="max-lg:hidden" />
                        <Table.Head id="actions" />
                    </Table.Header>
                    <Table.Body
                        items={list.items}
                        renderEmptyState={() => (
                            <EmptyState size="sm" className="py-12">
                                <EmptyState.Header pattern="none">
                                    <EmptyState.FeaturedIcon icon={MessageChatSquare} color="gray" />
                                </EmptyState.Header>
                                <EmptyState.Content className="mb-0">
                                    <EmptyState.Title>{list.isLoading ? "Завантаження…" : "Коментарів немає"}</EmptyState.Title>
                                </EmptyState.Content>
                            </EmptyState>
                        )}
                    >
                        {(comment) => (
                            <Table.Row id={comment.id}>
                                <Table.Cell>
                                    <p className="line-clamp-3 text-sm whitespace-pre-wrap text-primary">{comment.text}</p>
                                    {comment.is_hidden && (
                                        <Badge type="pill-color" size="sm" color="gray" className="mt-1.5">
                                            Приховано
                                        </Badge>
                                    )}
                                </Table.Cell>
                                <Table.Cell className="whitespace-nowrap">
                                    {comment.author.first_name} {comment.author.last_name}
                                </Table.Cell>
                                <Table.Cell>
                                    <Button color="link-color" size="sm" href={`/points/${comment.point_id}`} target="_blank">
                                        #{comment.point_id}
                                    </Button>
                                </Table.Cell>
                                <Table.Cell className="whitespace-nowrap max-lg:hidden">{formatDateTime(comment.created_at)}</Table.Cell>
                                <Table.Cell>
                                    <div className="flex items-center justify-end gap-1">
                                        <ButtonUtility
                                            color="tertiary"
                                            size="xs"
                                            icon={comment.is_hidden ? Eye : EyeOff}
                                            tooltip={comment.is_hidden ? "Показати" : "Приховати"}
                                            isDisabled={busyKey === `hide-${comment.id}`}
                                            onClick={() => toggleHidden(comment)}
                                        />
                                        <ButtonUtility color="tertiary" size="xs" icon={Trash01} tooltip="Видалити" onClick={() => setDeleting(comment)} />
                                    </div>
                                </Table.Cell>
                            </Table.Row>
                        )}
                    </Table.Body>
                </Table>
                {list.total > 0 && <ListPagination page={list.page} totalPages={list.totalPages} total={list.total} onPageChange={list.setPage} />}
            </TableCard.Root>

            <ConfirmModal
                isOpen={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Видалити коментар?"
                description="Коментар буде видалено назавжди. Якщо його треба лише прибрати з публічного доступу — приховайте його."
                confirmLabel="Видалити"
                isLoading={busyKey?.startsWith("delete-")}
                onConfirm={remove}
            />
        </div>
    );
};
