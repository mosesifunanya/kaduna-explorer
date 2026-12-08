import "./globals.css";
import { Suspense } from "react";
import Script from "next/script";
import RouteTransitionProvider from "@/components/RouteTransitionProvider";
import AppToaster from "@/components/AppToaster";
import AppDialogProvider from "@/components/AppDialogProvider";
import localFont from "next/font/local";
import { AuthProvider } from "@/components/AuthProvider";
import MobileBottomNavigation from "@/components/MobileBottomNavigation";
import { createSocialMetadata } from "@/lib/socialMetadata";

const playfair = localFont({
  src: "./fonts/playfair-display.woff2",
  variable: "--font-playfair",
  display: "optional",
  weight: "500 800",
});

const dmSans = localFont({
  src: "./fonts/dm-sans.woff2",
  variable: "--font-inter",
  display: "optional",
  weight: "400 800",
});

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.kadunaexplorer.com",
  ),
  ...createSocialMetadata({
    title: "Kaduna Explorer | Croc City",
    description:
      "Discover Kaduna's destinations, culture, food, events, accommodation and essential local services.",
    path: "/",
  }),
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <Script
          id="ke-native-scroll-restoration"
          strategy="beforeInteractive"
        >{`(function () {
          try {
            // Keep the browser's native scroll restoration enabled for hard
            // refreshes and history navigation, including Marketplace.
            // The previous manual mode caused a visible jump to the top.
            window.history.scrollRestoration = "auto";
          } catch (error) {}
        })();`}</Script>
        <script
          id="ke-theme-prepaint"
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                var root = document.documentElement;
                try {
                  if (window.location.pathname.startsWith("/marketplace")) {
                    var marketplaceTheme = window.localStorage.getItem("kaduna-explorer-marketplace-theme");
                    if (marketplaceTheme === "dark" || marketplaceTheme === "light") {
                      root.dataset.marketplaceTheme = marketplaceTheme;
                      root.style.colorScheme = marketplaceTheme;
                    }
                  }
                  if (window.location.pathname.startsWith("/admin")) {
                    var adminSettings = JSON.parse(window.localStorage.getItem("kaduna-explorer-admin-settings-v1") || "{}");
                    var adminTheme = adminSettings && adminSettings.appearance && adminSettings.appearance.theme || "light";
                    if (adminTheme === "system") {
                      adminTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
                    }
                    if (adminTheme !== "dark" && adminTheme !== "light") adminTheme = "light";
                    root.dataset.adminTheme = adminTheme;
                    root.classList.toggle("dark", adminTheme === "dark");
                    root.style.colorScheme = adminTheme;
                  }
                } catch (error) {}
              })();
            `,
          }}
        />
      </head>

      <body
        className={`${playfair.variable} ${dmSans.variable} font-[family-name:var(--font-inter)] antialiased`}
      >
        <AuthProvider>
          <AppDialogProvider>
            <RouteTransitionProvider>
              {children}
              <Suspense fallback={null}>
                <MobileBottomNavigation />
              </Suspense>
            </RouteTransitionProvider>

            <AppToaster />
          </AppDialogProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
