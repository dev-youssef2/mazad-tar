import type { Metadata } from "next";
import { Outfit, Tajawal } from "next/font/google";
import { AppProviders } from "@/components/providers/app-providers";
import { APP_NAME, APP_TAGLINE_AR } from "@/lib/constants";
import { getServerLocale } from "@/i18n/server";
import { isRtl } from "@/i18n/config";
import "./globals.css";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-tajawal",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://mazadtar.sa"),
  title: {
    default: `${APP_NAME} | مزادات السيارات في المملكة`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_TAGLINE_AR,
  applicationName: APP_NAME,
  keywords: ["مزاد سيارات", "سيارات السعودية", "مزادات مباشرة", "شراء سيارة"],
  robots: { index: true, follow: true },
  icons: { icon: "/favicon.ico", apple: "/brand/icon-192.png" },
  manifest: "/manifest.webmanifest",
  openGraph: { siteName: APP_NAME, locale: "ar_SA", type: "website", images: [{ url: "/brand/mazad-tar-og.png", width: 1200, height: 630, alt: "مزاد طار — مزادات السيارات في المملكة" }] },
  twitter: { card: "summary_large_image", images: ["/brand/mazad-tar-og.png"] },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();
  const dir = isRtl(locale) ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body
        className={`${tajawal.variable} ${outfit.variable} min-h-dvh font-sans antialiased`}
      >
        <AppProviders initialLocale={locale}>{children}</AppProviders>
      </body>
    </html>
  );
}
