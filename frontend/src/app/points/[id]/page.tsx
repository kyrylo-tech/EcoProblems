import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MarkerPin01, Route } from "@untitledui/icons";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { PointComments } from "@/components/points/point-comments";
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
    const canManage = Boolean(user && (isAdmin || user.id === point.author.id));
    const isPublic = point.status === "approved" && !point.is_hidden;

    const address = formatAddress(point.street, point.city);
    const kindLabel =
        point.type === "eco_problem"
            ? catalog?.eco_problem_kinds.find((kind) => kind.value === point.problem_kind)?.label
            : null;
    const wasteLabel = (value: string) => catalog?.waste_kinds.find((kind) => kind.value === value)?.label ?? value;
    const weekdayLabel = (value: Weekday) => catalog?.weekdays.find((day) => day.value === value)?.label ?? value;

    return (
        <div className="bg-secondary py-10 md:py-14">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 md:px-8">
                <nav aria-label="Навігаційний шлях">
                    <Button color="link-gray" size="sm" iconLeading={<ArrowLeft data-icon />} href={`/map?type=${point.type}`}>
                        {point.type === "collection" ? "До карти пунктів прийому" : "До карти екопроблем"}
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

                <article className="rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary md:p-8">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge type="color" size="md" color={point.type === "collection" ? "brand" : "orange"}>
                            {point.type === "collection" ? "Пункт прийому" : "Екологічна проблема"}
                        </Badge>
                        {kindLabel && (
                            <Badge type="color" size="md" color="gray">
                                {kindLabel}
                            </Badge>
                        )}
                    </div>
                    <h1 className="mt-3 text-display-sm font-semibold text-primary md:text-display-md">{point.title}</h1>
                    {address && (
                        <p className="mt-3 flex items-center gap-1.5 text-md text-tertiary">
                            <MarkerPin01 className="size-5 shrink-0 text-fg-quaternary" aria-hidden="true" />
                            {address}
                        </p>
                    )}

                    {point.photos.length > 0 && (
                        <div className="mt-6 grid gap-3 sm:grid-cols-2">
                            {point.photos.map((photo) => (
                                <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl ring-1 ring-secondary">
                                    <img src={photo.url} alt={`Фото точки «${point.title}»`} className="max-h-96 w-full object-cover" />
                                </a>
                            ))}
                        </div>
                    )}

                    <section className="mt-7">
                        <h2 className="text-lg font-semibold text-primary">Опис</h2>
                        <p className="mt-2 leading-relaxed whitespace-pre-wrap text-tertiary">{point.description || "Опис не додано."}</p>
                    </section>

                    {point.type === "collection" && (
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
                                ) : (
                                    <p className="mt-3 text-sm text-tertiary">Працює без обмежень (цілодобово).</p>
                                )}
                            </section>
                        </div>
                    )}

                    <p className="mt-7 text-sm text-quaternary">
                        Додав(ла) {point.author.first_name} {point.author.last_name} · {dateFormat.format(new Date(point.created_at))}
                    </p>

                    <div className="mt-6 flex flex-wrap gap-3">
                        <Button iconLeading={<Route data-icon />} href={directionsUrl(point.latitude, point.longitude)} target="_blank" rel="noopener noreferrer">
                            Прокласти маршрут
                        </Button>
                        <Button color="secondary" iconLeading={<MarkerPin01 data-icon />} href={`/map?type=${point.type}&point=${point.id}`}>
                            Показати на карті
                        </Button>
                    </div>

                    {canManage && (
                        <div className="mt-6 border-t border-secondary pt-6">
                            <p className="mb-3 text-sm font-medium text-secondary">{isAdmin && user?.id !== point.author.id ? "Адміністрування" : "Це ваша точка"}</p>
                            <PointOwnerActions pointId={point.id} title={point.title} isAdmin={isAdmin} />
                        </div>
                    )}
                </article>

                <PointComments pointId={point.id} isPublic={isPublic} user={user ? { id: user.id, role: user.role } : null} />
            </div>
        </div>
    );
}
