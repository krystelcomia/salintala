import React from "react";
import { AppLogo } from "@/components/AppLogo";

interface AuthSplitShellProps {
  sidebarContent: React.ReactNode;
  children: React.ReactNode;
  cardMaxWidth?: string;
}

/** Shared split authentication layout with the study background image behind a translucent form card. */
export function AuthSplitShell({
  sidebarContent,
  children,
  cardMaxWidth = "max-w-md",
}: AuthSplitShellProps) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Panel ng Pagkakakilanlan */}
      <div className="lg:w-5/12 bg-[#142642] text-[#FAF6EE] p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <AppLogo href="/" lightText />
        <div className="my-12 space-y-5 relative z-10">{sidebarContent}</div>
        <p className="text-xs text-[#E5A93C] italic font-serif-literary relative z-10">
          &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
        </p>
      </div>

      {/* Panel ng Pormularyo na may Likurang Larawan */}
      <div className="flex-1 relative overflow-hidden flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/images/auth-bg.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="hidden dark:block absolute inset-0 bg-[#0B1322]/55"
        />
        <div
          className={`relative z-10 w-full ${cardMaxWidth} rounded-3xl bg-white/70 dark:bg-[#131E33]/70 backdrop-blur-md border border-[#E5DCCB]/85 dark:border-[#243554]/85 p-7 sm:p-8 shadow-xl`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
