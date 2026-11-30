import { ArrowRight, CheckCircle, XCircle } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import type { WasteKindOption } from "@/lib/types";
import { wasteKindIcons } from "./icons";

/** What each waste kind includes (from /api/catalog), with a jump to matching points on the map. */
export const WasteKindsSection = ({ wasteKinds }: { wasteKinds: WasteKindOption[] }) => {
    return (
        <section id="waste" className="scroll-mt-24 bg-primary py-16 md:py-24">
            <div className="mx-auto w-full max-w-container px-4 md:px-8">
                <div className="flex w-full max-w-3xl flex-col">
                    <span className="text-sm font-semibold text-brand-secondary md:text-md">Що здавати</span>
                    <h2 className="mt-3 text-display-sm font-semibold text-primary md:text-display-md">Що можна здати на переробку</h2>
                    <p className="mt-4 text-lg text-tertiary md:mt-5 md:text-xl">
                        Коротко про кожен вид вторсировини: що приймають, а що ні. Вимоги конкретного пункту дивіться на його сторінці.
                    </p>
                </div>

                {wasteKinds.length === 0 ? (
                    <p className="mt-12 text-md text-tertiary">Не вдалося завантажити перелік вторсировини. Спробуйте оновити сторінку.</p>
                ) : (
                    <ul className="mt-12 grid grid-cols-1 gap-6 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
                        {wasteKinds.map((kind) => (
                            <li key={kind.value} className="flex">
                                <article className="flex w-full flex-col rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary ring-inset md:p-6">
                                    <div className="flex items-start gap-4">
                                        <FeaturedIcon icon={wasteKindIcons[kind.value]} size="lg" color="brand" theme="light" className="shrink-0" />
                                        <div className="min-w-0">
                                            <h3 className="text-lg font-semibold text-primary">{kind.label}</h3>
                                            <p className="mt-1 text-md text-tertiary">{kind.description}</p>
                                        </div>
                                    </div>

                                    <dl className="mt-6 flex flex-col gap-4 border-t border-secondary pt-5">
                                        <div className="flex gap-3">
                                            <CheckCircle className="mt-0.5 size-5 shrink-0 text-fg-success-secondary" aria-hidden="true" />
                                            <div>
                                                <dt className="text-sm font-semibold text-primary">Приймають</dt>
                                                <dd className="mt-0.5 text-sm text-tertiary">{kind.accepted}</dd>
                                            </div>
                                        </div>
                                        <div className="flex gap-3">
                                            <XCircle className="mt-0.5 size-5 shrink-0 text-fg-error-secondary" aria-hidden="true" />
                                            <div>
                                                <dt className="text-sm font-semibold text-primary">Не приймають</dt>
                                                <dd className="mt-0.5 text-sm text-tertiary">{kind.not_accepted}</dd>
                                            </div>
                                        </div>
                                    </dl>

                                    <div className="mt-auto pt-6">
                                        <Button color="secondary" size="md" iconTrailing={ArrowRight} href={`/map?type=collection&waste=${kind.value}`} className="w-full">
                                            Знайти пункти на карті
                                        </Button>
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
};
