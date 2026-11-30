import { ArrowRight } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { FeatureTextFeaturedIconCard } from "@/components/marketing/features/base-components/feature-text";
import type { WasteKindOption } from "@/lib/types";
import { wasteKindIcons } from "./icons";

/** Untitled UI `features-icon-cards-01`: what each waste kind includes, with a jump to matching points on the map. */
export const WasteKindsSection = ({ wasteKinds }: { wasteKinds: WasteKindOption[] }) => {
    return (
        <section id="waste" className="scroll-mt-18 bg-primary py-16 md:py-24">
            <div className="mx-auto w-full max-w-container px-4 md:px-8">
                <div className="flex w-full max-w-3xl flex-col">
                    <span className="text-sm font-semibold text-brand-secondary md:text-md">Що здавати</span>
                    <h2 className="mt-3 text-display-sm font-semibold text-primary md:text-display-md">Що можна здати на переробку</h2>
                    <p className="mt-4 text-lg text-tertiary md:mt-5 md:text-xl">
                        Коротко про кожен вид вторсировини: що приймають, а що ні. Вимоги конкретного пункту дивіться на його сторінці.
                    </p>
                </div>

                <div className="mt-12 md:mt-16">
                    {wasteKinds.length === 0 ? (
                        <p className="text-md text-tertiary">Не вдалося завантажити перелік вторсировини. Спробуйте оновити сторінку.</p>
                    ) : (
                        <ul className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {wasteKinds.map((kind) => (
                                <li key={kind.value} className="flex *:flex-1">
                                    <FeatureTextFeaturedIconCard
                                        icon={wasteKindIcons[kind.value]}
                                        title={kind.label}
                                        subtitle={kind.description}
                                        footer={
                                            <div className="flex flex-col gap-4">
                                                <dl className="flex flex-col gap-3 text-sm">
                                                    <div>
                                                        <dt className="font-semibold text-success-primary">Приймають</dt>
                                                        <dd className="mt-0.5 text-tertiary">{kind.accepted}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="font-semibold text-error-primary">Не приймають</dt>
                                                        <dd className="mt-0.5 text-tertiary">{kind.not_accepted}</dd>
                                                    </div>
                                                </dl>
                                                <Button color="link-color" size="lg" iconTrailing={ArrowRight} href={`/map?type=collection&waste=${kind.value}`} className="self-start">
                                                    Знайти пункти на карті
                                                </Button>
                                            </div>
                                        }
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
};
