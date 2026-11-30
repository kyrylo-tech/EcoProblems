"use client";

import { type ChangeEvent, type FC, type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ImagePlus, LogIn01, MarkerPin01, NavigationPointer01, Recording01, RefreshCw01, Trash01 } from "@untitledui/icons";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Radio as AriaRadio, RadioGroup as AriaRadioGroup } from "react-aria-components";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { ButtonUtility } from "@/components/base/buttons/button-utility";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { RadioButton, RadioButtonBase, RadioGroup } from "@/components/base/radio-buttons/radio-buttons";
import { Select } from "@/components/base/select/select";
import { TextArea } from "@/components/base/textarea/textarea";
import { FeaturedIcon } from "@/components/foundations/featured-icon/featured-icon";
import { InlineAlert } from "@/components/admin/shared";
import { ApiError, api } from "@/lib/api";
import { errorMessage } from "@/lib/admin-api";
import type { Catalog, DayHours, OwnPoint, PointPhoto, PointType, WasteKind, Weekday } from "@/lib/types";
import { cx } from "@/utils/cx";

const CoordinatePicker = dynamic(() => import("@/components/points/coordinate-picker").then((module) => module.CoordinatePicker), {
    ssr: false,
    loading: () => <div className="flex h-72 items-center justify-center rounded-xl bg-secondary text-sm text-tertiary ring-1 ring-secondary">Завантаження карти…</div>,
});

const MAX_PHOTOS = 10;
const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

type WeeklySchedule = Record<Weekday, DayHours | null>;

const DEFAULT_SCHEDULE: WeeklySchedule = {
    mon: { opens: "09:00", closes: "18:00" },
    tue: { opens: "09:00", closes: "18:00" },
    wed: { opens: "09:00", closes: "18:00" },
    thu: { opens: "09:00", closes: "18:00" },
    fri: { opens: "09:00", closes: "18:00" },
    sat: null,
    sun: null,
};

const TYPE_OPTIONS: { value: PointType; title: string; description: string; icon: FC<{ className?: string }> }[] = [
    {
        value: "eco_problem",
        title: "Екологічна проблема",
        description: "Звалище, забруднення води чи повітря, вирубка — те, що треба виправити.",
        icon: AlertTriangle,
    },
    {
        value: "collection",
        title: "Пункт прийому",
        description: "Місце, куди можна здати пластик, скло, папір, метал, батарейки чи одяг.",
        icon: Recording01,
    },
];

const toNumber = (value: string) => Number(value.trim().replace(",", "."));
const isValidCoordinate = (lat: string, lng: string) => {
    const a = toNumber(lat);
    const b = toNumber(lng);
    return lat.trim() !== "" && lng.trim() !== "" && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180;
};

async function uploadPhotos(pointId: number, files: File[]): Promise<PointPhoto[]> {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file, file.name));
    const response = await fetch(`/api/points/${pointId}/photos`, { method: "POST", body: formData });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, body);
    return body as PointPhoto[];
}

/** Radio card built from Untitled UI primitives (RadioButtonBase + FeaturedIcon). */
const TypeCard = ({ option }: { option: (typeof TYPE_OPTIONS)[number] }) => (
    <AriaRadio
        value={option.value}
        className={({ isSelected, isFocusVisible }) =>
            cx(
                "flex cursor-pointer gap-4 rounded-xl bg-primary p-4 ring-1 ring-secondary outline-focus-ring transition duration-100 ease-linear ring-inset hover:bg-primary_hover",
                isSelected && "bg-brand-primary_alt ring-2 ring-brand hover:bg-brand-primary_alt",
                isFocusVisible && "outline-2 outline-offset-2",
            )
        }
    >
        {({ isSelected, isFocusVisible }) => (
            <>
                <FeaturedIcon icon={option.icon} size="md" color={isSelected ? "brand" : "gray"} theme="modern" />
                <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-md font-semibold text-primary">{option.title}</span>
                    <span className="text-sm text-tertiary">{option.description}</span>
                </span>
                <RadioButtonBase isSelected={isSelected} isFocusVisible={isFocusVisible} size="md" />
            </>
        )}
    </AriaRadio>
);

const Section = ({ step, title, description, children }: { step: number; title: string; description?: string; children: ReactNode }) => (
    <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 shadow-xs ring-1 ring-secondary md:p-8">
        <div className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-solid text-sm font-semibold text-white">{step}</span>
            <div>
                <h2 className="text-lg font-semibold text-primary">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-tertiary">{description}</p>}
            </div>
        </div>
        {children}
    </section>
);

interface PointFormProps {
    catalog: Catalog | null;
    isAuthenticated: boolean;
    /** Edit mode when set. */
    point?: OwnPoint | null;
    /** Admin edits don't send the point back to moderation. */
    isAdmin?: boolean;
}

/** Create (POST /points) and edit (PATCH /points/{id}) a point; photos via /points/{id}/photos; address via /geo/reverse. */
export const PointForm = ({ catalog, isAuthenticated, point, isAdmin = false }: PointFormProps) => {
    const router = useRouter();
    const isEdit = Boolean(point);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [type, setType] = useState<PointType>(point?.type ?? "eco_problem");
    const [title, setTitle] = useState(point?.title ?? "");
    const [description, setDescription] = useState(point?.description ?? "");
    const [latitude, setLatitude] = useState(point ? String(point.latitude) : "");
    const [longitude, setLongitude] = useState(point ? String(point.longitude) : "");
    const [city, setCity] = useState(point?.city ?? "");
    const [street, setStreet] = useState(point?.street ?? "");
    const [addressTouched, setAddressTouched] = useState(isEdit);
    const [addressState, setAddressState] = useState<"idle" | "loading" | "done" | "failed">("idle");
    const [problemKind, setProblemKind] = useState<string>(point?.problem_kind ?? "");
    const [acceptedWaste, setAcceptedWaste] = useState<WasteKind[]>(point?.accepted_waste ?? []);
    const [scheduleMode, setScheduleMode] = useState<"always" | "hours" | "unknown">(
        point?.schedule_unknown ? "unknown" : point?.schedule ? "hours" : "always",
    );
    const [schedule, setSchedule] = useState<WeeklySchedule>((point?.schedule as WeeklySchedule | null) ?? DEFAULT_SCHEDULE);

    const [existingPhotos, setExistingPhotos] = useState<PointPhoto[]>(point?.photos ?? []);
    const [newPhotos, setNewPhotos] = useState<File[]>([]);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [deletingPhotoId, setDeletingPhotoId] = useState<number | null>(null);

    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [showCoordinates, setShowCoordinates] = useState(false);
    const [saved, setSaved] = useState<{ id: number; photoError: string | null } | null>(null);

    // Address suggestion from coordinates (GET /api/geo/reverse), unless the user typed their own
    useEffect(() => {
        if (addressTouched || !isValidCoordinate(latitude, longitude)) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setAddressState("loading");
            try {
                const params = new URLSearchParams({ lat: String(toNumber(latitude)), lng: String(toNumber(longitude)) });
                const address = await api<{ city: string | null; street: string | null }>(`/geo/reverse?${params}`, { signal: controller.signal });
                setCity(address.city ?? "");
                setStreet(address.street ?? "");
                setAddressState(address.city || address.street ? "done" : "failed");
            } catch {
                if (!controller.signal.aborted) setAddressState("failed");
            }
        }, 600);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [latitude, longitude, addressTouched]);

    const redetectAddress = () => {
        setAddressTouched(false);
        setAddressState("idle");
    };

    const useMyLocation = () => {
        if (!navigator.geolocation) {
            setFormError("Ваш браузер не підтримує визначення геолокації.");
            return;
        }
        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLatitude(position.coords.latitude.toFixed(6));
                setLongitude(position.coords.longitude.toFixed(6));
                setAddressTouched(false);
                setIsLocating(false);
            },
            (error) => {
                setFormError(error.code === error.PERMISSION_DENIED ? "Доступ до геолокації заборонено в налаштуваннях браузера." : "Не вдалося визначити місцезнаходження.");
                setIsLocating(false);
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const handlePhotoSelection = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = "";
        setPhotoError(null);
        if (existingPhotos.length + newPhotos.length + files.length > MAX_PHOTOS) return setPhotoError(`Можна додати не більше ${MAX_PHOTOS} фото.`);
        if (files.some((file) => !ACCEPTED_PHOTO_TYPES.includes(file.type))) return setPhotoError("Лише фото у форматі JPEG, PNG або WebP.");
        if (files.some((file) => file.size > MAX_PHOTO_SIZE)) return setPhotoError("Розмір одного фото — до 10 МБ.");
        setNewPhotos((current) => [...current, ...files]);
    };

    const deleteExistingPhoto = async (photo: PointPhoto) => {
        if (!point) return;
        setDeletingPhotoId(photo.id);
        setPhotoError(null);
        try {
            await api(`/points/${point.id}/photos/${photo.id}`, { method: "DELETE" });
            setExistingPhotos((current) => current.filter((p) => p.id !== photo.id));
        } catch (err) {
            setPhotoError(errorMessage(err));
        } finally {
            setDeletingPhotoId(null);
        }
    };

    const validate = (): string | null => {
        if (title.trim().length < 3 || title.trim().length > 120) return "Назва має містити від 3 до 120 символів.";
        if (!isValidCoordinate(latitude, longitude)) return "Позначте місце на карті або введіть координати.";
        if (type === "eco_problem" && !problemKind) return "Оберіть вид екологічної проблеми.";
        if (type === "collection" && acceptedWaste.length === 0) return "Оберіть хоча б один вид вторсировини.";
        if (type === "collection" && scheduleMode === "hours") {
            const days = WEEKDAYS.filter((day) => schedule[day]);
            if (days.length === 0) return "Оберіть хоча б один робочий день або режим «цілодобово».";
            if (days.some((day) => !schedule[day]?.opens || !schedule[day]?.closes || schedule[day]!.closes <= schedule[day]!.opens))
                return "Час закриття має бути пізніше за час відкриття.";
        }
        return null;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const problem = validate();
        setFormError(problem);
        if (problem) return;

        const payload = {
            type,
            title: title.trim(),
            description: description.trim() || null,
            latitude: toNumber(latitude),
            longitude: toNumber(longitude),
            city: city.trim() || null,
            street: street.trim() || null,
            problem_kind: type === "eco_problem" ? problemKind : null,
            accepted_waste: type === "collection" ? acceptedWaste : [],
            schedule: type === "collection" && scheduleMode === "hours" ? schedule : null,
            schedule_unknown: type === "collection" && scheduleMode === "unknown",
        };

        setIsSubmitting(true);
        try {
            const result = await api<OwnPoint>(isEdit ? `/points/${point!.id}` : "/points", {
                method: isEdit ? "PATCH" : "POST",
                body: JSON.stringify(payload),
            });
            let photoFailure: string | null = null;
            if (newPhotos.length > 0) {
                try {
                    await uploadPhotos(result.id, newPhotos);
                } catch (err) {
                    photoFailure = errorMessage(err);
                }
            }
            setSaved({ id: result.id, photoError: photoFailure });
            router.refresh();
        } catch (err) {
            setFormError(errorMessage(err));
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isAuthenticated) {
        return (
            <div className="flex flex-col items-start gap-4 rounded-2xl bg-primary p-6 shadow-xs ring-1 ring-secondary md:p-8">
                <FeaturedIcon icon={LogIn01} size="lg" color="brand" theme="light" />
                <div>
                    <h2 className="text-lg font-semibold text-primary">Увійдіть, щоб додати точку</h2>
                    <p className="mt-1 text-md text-tertiary">Так ми зможемо повідомити вас про результат модерації, а ви — редагувати свою точку.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button href="/login?next=/points/new">Увійти</Button>
                    <Button color="secondary" href="/register?next=/points/new">
                        Зареєструватися
                    </Button>
                </div>
            </div>
        );
    }

    if (!catalog) {
        return <InlineAlert tone="error">Не вдалося завантажити довідники. Оновіть сторінку трохи пізніше.</InlineAlert>;
    }

    if (saved) {
        const goesToModeration = !isAdmin;
        return (
            <div className="flex flex-col items-start gap-4 rounded-2xl bg-primary p-6 shadow-xs ring-1 ring-secondary md:p-8" role="status">
                <FeaturedIcon icon={MarkerPin01} size="lg" color="success" theme="light" />
                <div>
                    <h2 className="text-lg font-semibold text-primary">{isEdit ? "Зміни збережено" : "Дякуємо! Точку додано"}</h2>
                    <p className="mt-1 text-md text-tertiary">
                        {goesToModeration
                            ? "Вона з'явиться на карті після перевірки модератором. Статус можна відстежувати в розділі «Мої точки»."
                            : "Точка вже опублікована."}
                    </p>
                </div>
                {saved.photoError && <InlineAlert tone="error">Точку збережено, але фото не завантажено: {saved.photoError} Спробуйте додати їх під час редагування.</InlineAlert>}
                <div className="flex flex-wrap gap-3">
                    <Button href={`/points/${saved.id}`}>Переглянути точку</Button>
                    <Button color="secondary" href="/points/mine">
                        Мої точки
                    </Button>
                    {!isEdit && (
                        <Button color="link-gray" onClick={() => window.location.reload()}>
                            Додати ще одну
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    const totalPhotos = existingPhotos.length + newPhotos.length;

    return (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
            {isEdit && !isAdmin && point?.status === "approved" && (
                <InlineAlert tone="error">Після збереження змін точка тимчасово зникне з карти — до повторної перевірки модератором.</InlineAlert>
            )}

            <Section step={1} title="Що ви додаєте?">
                <AriaRadioGroup aria-label="Тип точки" value={type} onChange={(value) => setType(value as PointType)} className="grid gap-3 md:grid-cols-2">
                    {TYPE_OPTIONS.map((option) => (
                        <TypeCard key={option.value} option={option} />
                    ))}
                </AriaRadioGroup>
            </Section>

            <Section step={2} title="Де це?" description="Натисніть на карту, щоб поставити позначку, або визначте своє місцезнаходження.">
                <div className="flex flex-wrap gap-3">
                    <Button color="secondary" size="sm" iconLeading={NavigationPointer01} isLoading={isLocating} onClick={useMyLocation}>
                        Моє місцезнаходження
                    </Button>
                </div>
                <CoordinatePicker
                    latitude={latitude}
                    longitude={longitude}
                    onChange={(lat, lng) => {
                        setLatitude(lat);
                        setLongitude(lng);
                        setAddressTouched(false);
                    }}
                />
                <div className="grid gap-4 md:grid-cols-2">
                    <Input
                        label="Місто"
                        value={city}
                        onChange={(value) => {
                            setCity(value);
                            setAddressTouched(true);
                        }}
                        placeholder={addressState === "loading" ? "Визначаємо…" : "Наприклад, Львів"}
                    />
                    <Input
                        label="Вулиця, будинок"
                        value={street}
                        onChange={(value) => {
                            setStreet(value);
                            setAddressTouched(true);
                        }}
                        placeholder={addressState === "loading" ? "Визначаємо…" : "Наприклад, вул. Городоцька, 120"}
                    />
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tertiary">
                    <span>
                        {addressState === "loading" && "Визначаємо адресу за координатами…"}
                        {addressState === "done" && !addressTouched && "Адресу визначено автоматично — за потреби виправте."}
                        {addressState === "failed" && !addressTouched && "Адресу не вдалося визначити — впишіть її вручну або залиште порожньою."}
                        {addressState === "idle" && !isValidCoordinate(latitude, longitude) && "Адресу буде визначено після вибору місця на карті."}
                    </span>
                    {addressTouched && isValidCoordinate(latitude, longitude) && (
                        <Button color="link-color" size="sm" iconLeading={RefreshCw01} onClick={redetectAddress}>
                            Визначити адресу за картою
                        </Button>
                    )}
                </div>
                <div className="flex flex-col gap-3">
                    <Button
                        color="link-gray"
                        size="sm"
                        iconTrailing={<ChevronDown data-icon className={cx("transition duration-100 ease-linear", showCoordinates && "rotate-180")} />}
                        aria-expanded={showCoordinates}
                        onClick={() => setShowCoordinates((open) => !open)}
                        className="self-start"
                    >
                        Ввести координати вручну
                    </Button>
                    {showCoordinates && (
                    <div className="grid gap-4 md:grid-cols-2">
                        <Input label="Широта" inputMode="decimal" value={latitude} onChange={(v) => (setLatitude(v), setAddressTouched(false))} placeholder="50.4501" />
                        <Input label="Довгота" inputMode="decimal" value={longitude} onChange={(v) => (setLongitude(v), setAddressTouched(false))} placeholder="30.5234" />
                    </div>
                    )}
                </div>
            </Section>

            <Section step={3} title="Опишіть" description={type === "eco_problem" ? "Що сталося і що саме потрібно виправити." : "Назва пункту й корисні деталі для відвідувачів."}>
                <Input
                    isRequired
                    label="Назва"
                    value={title}
                    onChange={setTitle}
                    maxLength={120}
                    placeholder={type === "eco_problem" ? "Наприклад, стихійне звалище біля річки" : "Наприклад, Еко-пункт «Чисте місто»"}
                />
                {type === "eco_problem" ? (
                    <Select
                        isRequired
                        label="Вид проблеми"
                        placeholder="Оберіть вид"
                        value={problemKind || null}
                        onChange={(value) => setProblemKind(String(value))}
                        items={catalog.eco_problem_kinds.map((kind) => ({ id: kind.value, label: kind.label, supportingText: kind.description }))}
                    >
                        {(item) => <Select.Item id={item.id}>{item.label}</Select.Item>}
                    </Select>
                ) : (
                    <div className="flex flex-col gap-3">
                        <p className="text-sm font-medium text-secondary">
                            Що приймає пункт <span className="text-brand-tertiary">*</span>
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {catalog.waste_kinds.map((kind) => (
                                <Checkbox
                                    key={kind.value}
                                    label={kind.label}
                                    hint={kind.description}
                                    isSelected={acceptedWaste.includes(kind.value)}
                                    onChange={(selected) => setAcceptedWaste((current) => (selected ? [...current, kind.value] : current.filter((k) => k !== kind.value)))}
                                />
                            ))}
                        </div>
                    </div>
                )}
                <TextArea
                    label="Опис"
                    value={description}
                    onChange={setDescription}
                    maxLength={2000}
                    rows={4}
                    placeholder={type === "eco_problem" ? "Масштаб проблеми, як давно, чи є небезпека" : "Як знайти вхід, вимоги до сировини, контакти"}
                    hint={`${description.length}/2000`}
                />
            </Section>

            {type === "collection" && (
                <Section step={4} title="Графік роботи">
                    <RadioGroup aria-label="Режим роботи" value={scheduleMode} onChange={(value) => setScheduleMode(value as typeof scheduleMode)} className="gap-3">
                        <RadioButton value="always" label="Працює цілодобово" hint="Наприклад, контейнер на вулиці" />
                        <RadioButton value="hours" label="Працює за графіком" />
                        <RadioButton value="unknown" label="Невідомо" hint="Графік можна буде додати пізніше або уточнити в коментарях" />
                    </RadioGroup>
                    {scheduleMode === "hours" && (
                        <div className="flex flex-col gap-3">
                            {catalog.weekdays.map((day) => {
                                const hours = schedule[day.value];
                                return (
                                    <div key={day.value} className="grid items-center gap-3 sm:grid-cols-[10rem_1fr_1fr]">
                                        <Checkbox
                                            label={day.label}
                                            isSelected={Boolean(hours)}
                                            onChange={(selected) => setSchedule((c) => ({ ...c, [day.value]: selected ? (c[day.value] ?? { opens: "09:00", closes: "18:00" }) : null }))}
                                        />
                                        {hours ? (
                                            <>
                                                <Input aria-label={`${day.label}: відчиняється`} type="time" size="sm" value={hours.opens} onChange={(v) => setSchedule((c) => ({ ...c, [day.value]: { ...hours, opens: v } }))} />
                                                <Input aria-label={`${day.label}: зачиняється`} type="time" size="sm" value={hours.closes} onChange={(v) => setSchedule((c) => ({ ...c, [day.value]: { ...hours, closes: v } }))} />
                                            </>
                                        ) : (
                                            <span className="text-sm text-quaternary sm:col-span-2">Вихідний</span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Section>
            )}

            <Section step={type === "collection" ? 5 : 4} title="Фото" description={`Необов'язково, але дуже допомагає модераторам. До ${MAX_PHOTOS} фото, JPEG/PNG/WebP, до 10 МБ.`}>
                {totalPhotos > 0 && (
                    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                        {existingPhotos.map((photo) => (
                            <li key={`e-${photo.id}`} className="relative">
                                <img src={photo.url} alt="Фото точки" className="aspect-square w-full rounded-lg object-cover ring-1 ring-secondary" />
                                <ButtonUtility
                                    color="secondary"
                                    size="xs"
                                    icon={Trash01}
                                    tooltip="Видалити фото"
                                    isDisabled={deletingPhotoId === photo.id}
                                    onClick={() => deleteExistingPhoto(photo)}
                                    className="absolute top-1.5 right-1.5"
                                />
                            </li>
                        ))}
                        {newPhotos.map((file, index) => (
                            <li key={`n-${file.name}-${index}`} className="relative">
                                <img src={URL.createObjectURL(file)} alt={file.name} className="aspect-square w-full rounded-lg object-cover ring-1 ring-secondary" />
                                <Badge type="pill-color" size="sm" color="brand" className="absolute bottom-1.5 left-1.5">
                                    Нове
                                </Badge>
                                <ButtonUtility
                                    color="secondary"
                                    size="xs"
                                    icon={Trash01}
                                    tooltip="Прибрати"
                                    onClick={() => setNewPhotos((current) => current.filter((_, i) => i !== index))}
                                    className="absolute top-1.5 right-1.5"
                                />
                            </li>
                        ))}
                    </ul>
                )}
                <input ref={fileInputRef} type="file" accept={ACCEPTED_PHOTO_TYPES.join(",")} multiple hidden onChange={handlePhotoSelection} />
                <Button color="secondary" iconLeading={ImagePlus} isDisabled={totalPhotos >= MAX_PHOTOS} onClick={() => fileInputRef.current?.click()} className="self-start">
                    {totalPhotos > 0 ? "Додати ще фото" : "Додати фото"}
                </Button>
                {photoError && <p className="text-sm text-error-primary" role="alert">{photoError}</p>}
            </Section>

            {formError && <InlineAlert tone="error">{formError}</InlineAlert>}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button color="secondary" onClick={() => router.back()}>
                    Скасувати
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                    {isEdit ? "Зберегти зміни" : isAdmin ? "Опублікувати точку" : "Надіслати на модерацію"}
                </Button>
            </div>
        </form>
    );
};
