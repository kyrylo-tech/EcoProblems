"use client";

import { AlertTriangle, MarkerPin01 } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { NavMenuItemLink } from "./base-components/nav-menu-item";

/** Untitled UI `dropdown-menu-simple-with-footer`: the two layers of the map. */

const items = [
    {
        title: "Пункти прийому",
        subtitle: "Куди здати пластик, скло, папір, метал, батарейки та одяг.",
        href: "/map?type=collection",
        Icon: MarkerPin01,
    },
    {
        title: "Екопроблеми",
        subtitle: "Стихійні звалища, забруднення води й повітря, вирубка дерев.",
        href: "/map?type=eco_problem",
        Icon: AlertTriangle,
    },
];

export const DropdownMenuMap = () => {
    return (
        <div className="px-3 pb-2 md:max-w-84 md:p-0">
            <nav className="overflow-hidden rounded-xl bg-secondary shadow-xs ring-1 ring-secondary_alt md:rounded-2xl md:shadow-lg">
                <ul className="flex flex-col gap-0.5 rounded-xl bg-primary py-2 ring-1 ring-secondary md:rounded-t-2xl md:p-2">
                    {items.map(({ title, subtitle, href, Icon }) => (
                        <li key={title}>
                            <NavMenuItemLink icon={Icon} title={title} subtitle={subtitle} href={href} />
                        </li>
                    ))}
                </ul>
                <div className="flex justify-center px-4 py-5 text-center sm:px-5">
                    <Button href="/map" color="link-color" size="md">
                        Відкрити всю карту
                    </Button>
                </div>
            </nav>
        </div>
    );
};
