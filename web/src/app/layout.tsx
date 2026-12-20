import type { Metadata } from "next";
import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";
import { I18nProvider } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ReminderSync from "@/components/ReminderSync";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrument = Playfair_Display({ variable: "--font-instrument", weight: ["500", "600"], style: ["normal", "italic"], subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Openly — стипендії, обміни, хакатони та стажування для студентів",
  description: "Персональний навігатор можливостей для школярів і студентів: стипендії, обміни, літні школи, хакатони та стажування в Україні, Європі та США — тільки ті, куди ти можеш подати.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk">
      <body className={`${geistSans.variable} ${geistMono.variable} ${instrument.variable} min-h-dvh`}>
        <div className="aurora" aria-hidden />
        <div className="grain" aria-hidden />
        <I18nProvider>
          <Header />
          <ReminderSync />
          {children}
          <Footer />
        </I18nProvider>
      </body>
    </html>
  );
}
