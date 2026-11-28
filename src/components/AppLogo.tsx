import Image from "next/image";
import Link from "next/link";

export function AppLogo({
  href = "/",
  compact = false,
  lightText = false,
  size = "default",
}: {
  href?: string;
  compact?: boolean;
  lightText?: boolean;
  size?: "default" | "sidebar";
}) {
  const isSidebar = size === "sidebar";
  return (
    <Link
      href={href}
      className={`inline-flex items-center group focus:outline-none shrink-0 ${
        isSidebar ? "gap-2" : "gap-2.5"
      }`}
    >
      <span
        className={`flex items-center justify-center rounded-full overflow-hidden bg-[#0F1D33] shadow-sm ring-1 ring-[#C68B2C]/45 group-hover:scale-105 transition-transform shrink-0 ${
          isSidebar ? "h-8 w-8" : "h-10 w-10"
        }`}
      >
        <Image
          src="/images/salintala-logo.png"
          alt="Logo ng SALINTALA"
          width={40}
          height={40}
          priority
          className="h-full w-full object-cover"
        />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif-literary font-bold whitespace-nowrap ${
              isSidebar ? "text-[15px] tracking-wide" : "text-lg tracking-wider"
            } ${lightText ? "text-[#FAF6EE]" : "text-[#142642] dark:text-[#FAF6EE]"}`}
          >
            SALINTALA
          </span>
          <span
            className={`font-semibold uppercase mt-0.5 whitespace-nowrap ${
              isSidebar ? "text-[8.5px] tracking-[0.08em]" : "text-[10px] tracking-widest font-medium"
            } ${lightText ? "text-[#E5A93C]" : "text-[#B4781A] dark:text-[#E5A93C]"}`}
          >
            Panitikang Pilipino
          </span>
        </span>
      )}
    </Link>
  );
}
