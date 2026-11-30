"use client";

import type { ReactNode } from "react";
import { LinkExternal01, MarkerPin01 } from "@untitledui/icons";
import { SlideoutMenu } from "@/components/application/slideout-menus/slideout-menu";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { formatAddress } from "@/lib/format";
import type { AdminPoint, Catalog, OwnPoint, Weekday } from "@/lib/types";
import { StatusBadge, TypeBadge, formatDateTime } from "./shared";

type AnyPoint = AdminPoint | OwnPoint;

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex flex-col gap-1">
        <dt className="text-sm font-medium text-secondary">{label}</dt>
        <dd className="text-sm text-tertiary">{children}</dd>
    </div>
);

const WEEKDAY_ORDER: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

interface PointDetailsSlideoutProps {
    point: AnyPoint | null;
    catalog: Catalog | null;
    onClose: () => void;
    /** Buttons for the footer (moderation for admins, delete for authors). */
    actions?: ReactNode;
}

/** Untitled UI `SlideoutMenu` with everything a moderator needs to decide on a point. */
export const PointDetailsSlideout = ({ point, catalog, onClose, actions }: PointDetailsSlideoutProps) => {
    const wasteLabel = (value: string) => catalog?.waste_kinds.find((k) => k.value === value)?.label ?? value;
    const problemLabel = (value: string) => catalog?.eco_problem_kinds.find((k) => k.value === value)?.label ?? value;
    const weekdayLabel = (value: Weekday) => catalog?.weekdays.find((d) => d.value === value)?.short_label ?? value;

    const author = point?.author;
    const authorEmail = author && "email" in author ? author.email : null;

    return (
        <SlideoutMenu isOpen={point !== null} onOpenChange={(open) => !open && onClose()} isDismissable>
            {({ close }) =>
                point && (
                    <>
                        <SlideoutMenu.Header onClose={close} className="flex flex-col gap-3 pr-12">
                            <div className="flex flex-wrap items-center gap-2">
                                <TypeBadge type={point.type} />
                                <StatusBadge status={point.status} isHidden={point.is_hidden} />
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-primary">{point.title}</h2>
                                <p className="mt-1 text-sm text-tertiary">{formatAddress(point.street, point.city) || "Адресу не визначено"}</p>
                            </div>
                        </SlideoutMenu.Header>

                        <SlideoutMenu.Content>
                            {point.status === "rejected" && point.rejection_reason && (
                                <div className="rounded-xl bg-error-primary p-4 ring-1 ring-error_subtle ring-inset">
                                    <p className="text-sm font-semibold text-error-primary">Причина відхилення</p>
                                    <p className="mt-1 text-sm text-error-primary">{point.rejection_reason}</p>
                                </div>
                            )}

                            {point.photos.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {point.photos.map((photo) => (
                                        <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg ring-1 ring-secondary">
                                            <img src={photo.url} alt={`Фото «${point.title}»`} className="aspect-square w-full object-cover" />
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="rounded-lg bg-secondary p-3 text-sm text-tertiary">Фото не додано.</p>
                            )}

                            <dl className="flex flex-col gap-5">
                                <Field label="Опис">
                                    <span className="whitespace-pre-wrap">{point.description || "Опис не додано."}</span>
                                </Field>

                                {point.type === "eco_problem" && point.problem_kind && <Field label="Вид проблеми">{problemLabel(point.problem_kind)}</Field>}

                                {point.type === "collection" && (
                                    <>
                                        <Field label="Приймають">
                                            <span className="flex flex-wrap gap-1">
                                                {point.accepted_waste.map((kind) => (
                                                    <Badge key={kind} type="pill-color" size="sm" color="gray">
                                                        {wasteLabel(kind)}
                                                    </Badge>
                                                ))}
                                            </span>
                                        </Field>
                                        <Field label="Графік роботи">
                                            {point.schedule ? (
                                                <span className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
                                                    {WEEKDAY_ORDER.map((day) => {
                                                        const hours = point.schedule?.[day];
                                                        return [
                                                            <span key={`${day}-l`} className="font-medium text-secondary">
                                                                {weekdayLabel(day)}
                                                            </span>,
                                                            <span key={`${day}-v`}>{hours ? `${hours.opens}–${hours.closes}` : "вихідний"}</span>,
                                                        ];
                                                    })}
                                                </span>
                                            ) : point.schedule_unknown ? (
                                                "Невідомо"
                                            ) : (
                                                "Без обмежень (цілодобово)"
                                            )}
                                        </Field>
                                    </>
                                )}

                                <Field label="Координати">
                                    <Button
                                        color="link-color"
                                        size="sm"
                                        iconLeading={MarkerPin01}
                                        href={`https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=17/${point.latitude}/${point.longitude}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                                    </Button>
                                </Field>

                                {author && (
                                    <Field label="Автор">
                                        {author.first_name} {author.last_name}
                                        {authorEmail && <span className="block">{authorEmail}</span>}
                                    </Field>
                                )}

                                <div className="grid grid-cols-2 gap-5">
                                    <Field label="Створено">{formatDateTime(point.created_at)}</Field>
                                    <Field label="Оновлено">{formatDateTime(point.updated_at)}</Field>
                                    <Field label="Модерація">{formatDateTime(point.moderated_at)}</Field>
                                    <Field label="Коментарі">{point.comments_count}</Field>
                                </div>
                            </dl>

                            {point.status === "approved" && !point.is_hidden && (
                                <Button color="link-gray" size="sm" iconTrailing={LinkExternal01} href={`/points/${point.id}`} target="_blank" className="self-start pb-6">
                                    Відкрити сторінку точки
                                </Button>
                            )}
                        </SlideoutMenu.Content>

                        {actions && <SlideoutMenu.Footer className="flex flex-wrap justify-end gap-3">{actions}</SlideoutMenu.Footer>}
                    </>
                )
            }
        </SlideoutMenu>
    );
};
