"use client";

import { useState } from "react";
import { SearchLg, ShieldTick, Users01 } from "@untitledui/icons";
import { EmptyState } from "@/components/application/empty-state/empty-state";
import { Table, TableCard } from "@/components/application/table/table";
import { AvatarLabelGroup } from "@/components/base/avatar/avatar-label-group";
import { Badge } from "@/components/base/badges/badges";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { adminApi } from "@/lib/admin-api";
import type { User, UserRole } from "@/lib/types";
import { ConfirmModal, InlineAlert, ListPagination, formatDateTime, useAction, usePagedList } from "./shared";

type RoleFilter = UserRole | "all";
type Filters = { role: RoleFilter; q: string };

const loadUsers = (f: Filters, offset: number, limit: number) =>
    adminApi.users({ role: f.role === "all" ? undefined : f.role, q: f.q || undefined, limit, offset });

const initials = (user: User) => `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase();

export const UsersPanel = ({ currentUserId }: { currentUserId: number }) => {
    const [role, setRole] = useState<RoleFilter>("all");
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const list = usePagedList<User, Filters>({ role, q: query }, loadUsers);
    const { run, busyKey, notice, clearNotice } = useAction(list.reload);
    const [changing, setChanging] = useState<User | null>(null);

    const nextRole = (user: User): UserRole => (user.role === "admin" ? "user" : "admin");

    const confirmChange = async () => {
        if (!changing) return;
        const role = nextRole(changing);
        const name = `${changing.first_name} ${changing.last_name}`;
        const ok = await run(
            `role-${changing.id}`,
            () => adminApi.setRole(changing.id, role),
            role === "admin" ? `${name} тепер адміністратор` : `${name} більше не адміністратор`,
        );
        if (ok) setChanging(null);
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <ButtonGroup size="sm" aria-label="Роль" selectedKeys={[role]} disallowEmptySelection onSelectionChange={(keys) => setRole([...keys][0] as RoleFilter)}>
                    <ButtonGroupItem id="all">Усі</ButtonGroupItem>
                    <ButtonGroupItem id="admin">Адміністратори</ButtonGroupItem>
                    <ButtonGroupItem id="user">Користувачі</ButtonGroupItem>
                </ButtonGroup>
                <form
                    role="search"
                    className="flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setQuery(search.trim());
                    }}
                >
                    <Input
                        size="sm"
                        icon={SearchLg}
                        aria-label="Пошук користувачів"
                        placeholder="Ім'я, прізвище або пошта"
                        value={search}
                        onChange={(value) => {
                            setSearch(value);
                            if (!value.trim()) setQuery("");
                        }}
                        className="sm:w-64"
                    />
                    <Button type="submit" color="secondary" size="sm">
                        Знайти
                    </Button>
                </form>
            </div>

            {notice && (
                <InlineAlert tone={notice.tone} onClose={clearNotice}>
                    {notice.text}
                </InlineAlert>
            )}
            {list.error && <InlineAlert tone="error">{list.error}</InlineAlert>}

            <TableCard.Root>
                <TableCard.Header title="Користувачі" badge={`${list.total}`} description="Адміністратори модерують точки й коментарі та керують ролями." />
                <Table aria-label="Користувачі">
                    <Table.Header>
                        <Table.Head id="user" label="Користувач" isRowHeader className="w-full min-w-64" />
                        <Table.Head id="role" label="Роль" />
                        <Table.Head id="created" label="Зареєстровано" className="max-md:hidden" />
                        <Table.Head id="actions" />
                    </Table.Header>
                    <Table.Body
                        items={list.items}
                        renderEmptyState={() => (
                            <EmptyState size="sm" className="py-12">
                                <EmptyState.Header pattern="none">
                                    <EmptyState.FeaturedIcon icon={Users01} color="gray" />
                                </EmptyState.Header>
                                <EmptyState.Content className="mb-0">
                                    <EmptyState.Title>{list.isLoading ? "Завантаження…" : "Нікого не знайдено"}</EmptyState.Title>
                                </EmptyState.Content>
                            </EmptyState>
                        )}
                    >
                        {(user) => {
                            const isSelf = user.id === currentUserId;
                            return (
                                <Table.Row id={user.id}>
                                    <Table.Cell>
                                        <AvatarLabelGroup size="md" initials={initials(user)} title={`${user.first_name} ${user.last_name}${isSelf ? " (ви)" : ""}`} subtitle={user.email} />
                                    </Table.Cell>
                                    <Table.Cell>
                                        <Badge type="pill-color" size="sm" color={user.role === "admin" ? "brand" : "gray"}>
                                            {user.role === "admin" ? "Адміністратор" : "Користувач"}
                                        </Badge>
                                    </Table.Cell>
                                    <Table.Cell className="whitespace-nowrap max-md:hidden">{formatDateTime(user.created_at)}</Table.Cell>
                                    <Table.Cell>
                                        <div className="flex justify-end">
                                            <Button
                                                color={user.role === "admin" ? "secondary-destructive" : "secondary"}
                                                size="sm"
                                                iconLeading={user.role === "admin" ? undefined : ShieldTick}
                                                isDisabled={isSelf}
                                                isLoading={busyKey === `role-${user.id}`}
                                                onClick={() => setChanging(user)}
                                                className="whitespace-nowrap"
                                            >
                                                {user.role === "admin" ? "Забрати права" : "Зробити адміном"}
                                            </Button>
                                        </div>
                                    </Table.Cell>
                                </Table.Row>
                            );
                        }}
                    </Table.Body>
                </Table>
                {list.total > 0 && <ListPagination page={list.page} totalPages={list.totalPages} total={list.total} onPageChange={list.setPage} />}
            </TableCard.Root>

            <ConfirmModal
                isOpen={changing !== null}
                onOpenChange={(open) => !open && setChanging(null)}
                tone={changing?.role === "admin" ? "error" : "warning"}
                icon={ShieldTick}
                title={changing?.role === "admin" ? "Забрати права адміністратора?" : "Зробити адміністратором?"}
                description={
                    changing?.role === "admin"
                        ? `${changing.first_name} ${changing.last_name} більше не зможе модерувати точки й коментарі.`
                        : `${changing?.first_name} ${changing?.last_name} зможе схвалювати, відхиляти й приховувати точки, керувати коментарями та ролями.`
                }
                confirmLabel={changing?.role === "admin" ? "Забрати права" : "Зробити адміном"}
                isLoading={busyKey?.startsWith("role-")}
                onConfirm={confirmChange}
            />
        </div>
    );
};
