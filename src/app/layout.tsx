import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "SALINTALA — Digital na Aklatan ng Panitikang Pilipino",
  description:
    "Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman. Tuklasin at basahin ang yaman ng panitikang Pilipino.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tl" suppressHydrationWarning>
      <body className="min-h-screen bg-[#FAF6EE] text-[#172030] dark:bg-[#0B1322] dark:text-[#F4EFE6] transition-colors duration-200">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
