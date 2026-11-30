import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Expand01, MarkerPin01, Route } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { PointComments } from "@/components/points/point-comments";
import { PointLocationMap } from "@/components/points/point-location-map";
import { PointOwnerActions } from "@/components/points/point-owner-actions";
import { fetchBackendAsUser, getCurrentUser } from "@/lib/current-user";
import { directionsUrl, formatAddress } from "@/lib/format";
import { fetchBackend } from "@/lib/server-api";
import type { Catalog, OwnPoint, Weekday } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const dateFormat = new Intl.DateTimeFormat("uk-UA", { dateStyle: "long" });

async function loadPoint(id: string) {
    if (!/^\d+$/.test(id)) return null;
    // As the signed-in user: authors and admins also see pending / rejected / hidden points
    return fetchBackendAsUser<OwnPoint>(`/points/${id}`);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const point = await loadPoint((await params).id);
    return point ? { title: point.title, description: formatAddress(point.street, point.city) || undefined } : { title: "Точку не знайдено" };
}

export default async function PointPage({ params }: Params) {
    const { id } = await params;
    const [point, user, catalog] = await Promise.all([loadPoint(id), getCurrentUser(), fetchBackend<Catalog>("/catalog")]);
    if (!point) notFound();

    const isAdmin = user?.role === "admin";
    const isAuthor = user?.id === point.author.id;
    const canManage = Boolean(isAdmin || isAuthor);
    const isPublic = point.status === "approved" && !point.is_hidden;
    const isCollection = point.type === "collection";

    const address = formatAddress(point.street, point.city);
    const kindLabel = !isCollection ? catalog?.eco_problem_kinds.find((kind) => kind.value === point.problem_kind)?.label : null;
    const wasteLabel = (value: string) => catalog?.waste_kinds.find((kind) => kind.value === value)?.label ?? value;
    const weekdayLabel = (value: Weekday) => catalog?.weekdays.find((day) => day.value === value)?.label ?? value;

    return (
        <div className="bg-primary py-8 md:py-12">
            <div className="mx-auto flex w-full max-w-container flex-col gap-6 px-4 md:px-8">
                <nav aria-label="Навігаційний шлях">
                    <Button color="link-gray" size="sm" iconLeading={<ArrowLeft data-icon />} href={`/map?type=${point.type}`}>
                        {isCollection ? "До карти пунктів прийому" : "До карти екопроблем"}
                    </Button>
                </nav>

                {!isPublic && (
                    <div
                        className={
                            point.status === "rejected"
                                ? "rounded-xl bg-error-primary p-4 ring-1 ring-error_subtle ring-inset"
                                : "rounded-xl bg-warning-primary p-4 ring-1 ring-secondary ring-inset"
                        }
                    >
                        <p className={point.status === "rejected" ? "text-sm font-semibold text-error-primary" : "text-sm font-semibold text-warning-primary"}>
                            {point.status === "pending" && "Точка на модерації"}
                            {point.status === "rejected" && "Точку відхилено"}
                            {point.status === "approved" && point.is_hidden && "Точку приховано адміністратором"}
                        </p>
                        <p className="mt-1 text-sm text-secondary">
                            {point.status === "pending" && "Її бачите лише ви та адміністратори. Після схвалення вона з'явиться на карті."}
                            {point.status === "rejected" && (point.rejection_reason ? `Причина: ${point.rejection_reason}. ` : "") + "Виправте точку — і вона знову піде на перевірку."}
                            {point.status === "approved" && point.is_hidden && "Відвідувачі її не бачать."}
                        </p>
                    </div>
                )}

                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                    {/* Column 1: information */}
                    <div className="flex min-w-0 flex-col gap-6">
                        <article className="rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary md:p-8">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge type="color" size="md" color={isCollection ? "brand" : "error"}>
                                    {isCollection ? "Пункт прийому" : "Екологічна проблема"}
                                </Badge>
                                {kindLabel && (
                                    <Badge type="color" size="md" color="gray">
                                        {kindLabel}
                                    </Badge>
                                )}
                            </div>
                            <h1 className="mt-3 text-display-xs font-semibold text-primary md:text-display-sm">{point.title}</h1>
                            {address && (
                                <p className="mt-2 flex items-center gap-1.5 text-md text-tertiary">
                                    <MarkerPin01 className="size-5 shrink-0 text-fg-quaternary" aria-hidden="true" />
                                    {address}
                                </p>
                            )}

                            {point.photos.length > 0 && (
                                <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {point.photos.map((photo, index) => (
                                        <li key={photo.id} className={index === 0 && point.photos.length > 2 ? "col-span-2 row-span-2" : undefined}>
                                            <a href={photo.url} target="_blank" rel="noopener noreferrer" className="block size-full overflow-hidden rounded-xl ring-1 ring-secondary">
                                                <img src={photo.url} alt={`Фото ${index + 1}: «${point.title}»`} className="aspect-[4/3] size-full object-cover transition duration-200 hover:scale-[1.02]" />
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <section className="mt-7">
                                <h2 className="text-lg font-semibold text-primary">Опис</h2>
                                <p className="mt-2 leading-relaxed whitespace-pre-wrap text-tertiary">{point.description || "Опис не додано."}</p>
                            </section>

                            {isCollection && (
                                <div className="mt-7 grid gap-7 md:grid-cols-2">
                                    <section>
                                        <h2 className="text-lg font-semibold text-primary">Що приймають</h2>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {point.accepted_waste.map((kind) => (
                                                <Badge key={kind} type="pill-color" size="md" color="brand">
                                                    {wasteLabel(kind)}
                                                </Badge>
                                            ))}
                                        </div>
                                        <Button color="link-color" size="sm" href="/#waste" className="mt-3">
                                            Що приймають і що ні — детальніше
                                        </Button>
                                    </section>
                                    <section>
                                        <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
                                            <Clock className="size-5 text-fg-quaternary" aria-hidden="true" />
                                            Графік роботи
                                        </h2>
                                        {point.schedule ? (
                                            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                                                {WEEKDAYS.map((day) => {
                                                    const hours = point.schedule?.[day];
                                                    return [
                                                        <dt key={`${day}-d`} className="font-medium text-secondary">
                                                            {weekdayLabel(day)}
                                                        </dt>,
                                                        <dd key={`${day}-h`} className={hours ? "text-tertiary" : "text-quaternary"}>
                                                            {hours ? `${hours.opens} – ${hours.closes}` : "Вихідний"}
                                                        </dd>,
                                                    ];
                                                })}
                                            </dl>
                                        ) : point.schedule_unknown ? (
                                            <p className="mt-3 text-sm text-tertiary">Графік невідомий — уточніть на місці або в коментарях.</p>
                                        ) : (
                                            <p className="mt-3 text-sm text-tertiary">Працює без обмежень (цілодобово).</p>
                                        )}
                                    </section>
                                </div>
                            )}

                            <p className="mt-7 text-sm text-quaternary">
                                Додав(ла) {point.author.first_name} {point.author.last_name} · {dateFormat.format(new Date(point.created_at))}
                            </p>

                            {canManage && (
                                <div className="mt-6 border-t border-secondary pt-6">
                                    <p className="mb-3 text-sm font-medium text-secondary">{isAuthor ? "Це ваша точка" : "Адміністрування"}</p>
                                    <PointOwnerActions pointId={point.id} title={point.title} isAdmin={isAdmin} />
                                </div>
                            )}
                        </article>

                        <PointComments pointId={point.id} isPublic={isPublic} user={user ? { id: user.id, role: user.role } : null} />
                    </div>

                    {/* Column 2: map */}
                    <aside className="flex flex-col gap-3 lg:sticky lg:top-24" aria-label="Розташування на карті">
                        <div className="relative h-80 overflow-hidden rounded-2xl shadow-xs ring-1 ring-secondary md:h-100 lg:h-[calc(100dvh-12rem)] lg:max-h-180">
                            <PointLocationMap point={point} catalog={catalog} />
                        </div>
                        <div className="flex flex-col gap-3 rounded-2xl bg-primary p-4 shadow-xs ring-1 ring-secondary">
                            <div className="text-sm">
                                <p className="font-medium text-secondary">{address || "Адресу не вказано"}</p>
                                <p className="text-tertiary">
                                    {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                                </p>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <Button size="md" iconLeading={<Route data-icon />} href={directionsUrl(point.latitude, point.longitude)} target="_blank" rel="noopener noreferrer">
                                    Маршрут
                                </Button>
                                <Button size="md" color="secondary" iconLeading={<Expand01 data-icon />} href={`/map?type=${point.type}&point=${point.id}`}>
                                    На великій карті
                                </Button>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
