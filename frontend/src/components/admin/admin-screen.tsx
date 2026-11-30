"use client";

import { useCallback, useEffect, useState } from "react";
import { MarkerPin01, MessageChatSquare, Users01 } from "@untitledui/icons";
import { Tab, TabList, TabPanel, Tabs } from "@/components/application/tabs/tabs";
import { adminApi } from "@/lib/admin-api";
import { plural } from "@/lib/format";
import type { Catalog, User } from "@/lib/types";
import { CommentsPanel } from "./comments-panel";
import { PointsPanel } from "./points-panel";
import { UsersPanel } from "./users-panel";

type TabId = "points" | "comments" | "users";

export const AdminScreen = ({ user, catalog }: { user: User; catalog: Catalog | null }) => {
    const [tab, setTab] = useState<TabId>("points");
    const [pendingCount, setPendingCount] = useState<number | null>(null);

    const refreshCounters = useCallback(() => {
        adminApi
            .points({ status: "pending", limit: 1, offset: 0 })
            .then((page) => setPendingCount(page.total))
            .catch(() => setPendingCount(null));
    }, []);

    useEffect(refreshCounters, [refreshCounters]);

    return (
        <section className="bg-primary py-8 md:py-12">
            <div className="mx-auto flex w-full max-w-container flex-col gap-6 px-4 md:gap-8 md:px-8">
                <div className="flex flex-col gap-1">
                    <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">Адмін-панель</h1>
                    <p className="text-md text-tertiary">
                        Вітаємо, {user.first_name}!{" "}
                        {pendingCount === null
                            ? "Модерація точок і коментарів, керування користувачами."
                            : pendingCount === 0
                              ? "Черга модерації порожня."
                              : `На модерації ${pendingCount} ${plural(pendingCount, ["точка", "точки", "точок"])}.`}
                    </p>
                </div>

                <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as TabId)}>
                    <TabList type="underline" size="md" aria-label="Розділи адмін-панелі" className="mb-6 overflow-x-auto">
                        <Tab id="points" icon={MarkerPin01} label="Точки" badge={pendingCount || undefined} />
                        <Tab id="comments" icon={MessageChatSquare} label="Коментарі" />
                        <Tab id="users" icon={Users01} label="Користувачі" />
                    </TabList>

                    <TabPanel id="points">
                        <PointsPanel catalog={catalog} onChanged={refreshCounters} />
                    </TabPanel>
                    <TabPanel id="comments">
                        <CommentsPanel />
                    </TabPanel>
                    <TabPanel id="users">
                        <UsersPanel currentUserId={user.id} />
                    </TabPanel>
                </Tabs>
            </div>
        </section>
    );
};
