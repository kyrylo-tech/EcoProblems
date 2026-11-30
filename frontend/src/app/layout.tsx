import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { FooterLarge02 } from "@/components/marketing/footers/footer-large-02";
import { Header } from "@/components/marketing/header-navigation/header";
import { getCurrentUser } from "@/lib/current-user";
import { RouteProvider } from "@/providers/router-provider";
import { Theme } from "@/providers/theme";
import "@/styles/globals.css";
import "leaflet/dist/leaflet.css";
import { cx } from "@/utils/cx";

const inter = Inter({
    subsets: ["latin", "cyrillic"],
    display: "swap",
    variable: "--font-inter",
});

export const metadata: Metadata = {
    title: {
        default: "Eco Guard — карта пунктів прийому вторсировини",
        template: "%s · Eco Guard",
    },
    description:
        "Пункти прийому пластику, скла, паперу, металу та батарейок на одній карті: з адресами, графіком і типами вторсировини. Повідомляйте про екологічні проблеми поруч.",
};

export const viewport: Viewport = {
    themeColor: "#099250",
    colorScheme: "light dark",
};

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const user = await getCurrentUser();

    return (
        <html lang="uk" suppressHydrationWarning>
            <body className={cx(inter.variable, "bg-primary antialiased")}>
                <RouteProvider>
                    <Theme>
                        <div className="flex min-h-dvh flex-col">
                            <Header user={user} isFloating className="sticky top-0 z-50 bg-primary/70 backdrop-blur-lg md:h-22 md:py-3 max-md:border-b max-md:border-secondary max-md:bg-primary" />
                            <main className="flex-1">{children}</main>
                            <FooterLarge02 />
                        </div>
                    </Theme>
                </RouteProvider>
            </body>
        </html>
    );
}
