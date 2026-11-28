import Link from "next/link";

export function AppLogo({
  href = "/",
  compact = false,
  lightText = false,
}: {
  href?: string;
  compact?: boolean;
  lightText?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142642] text-[#E5A93C] shadow-sm ring-1 ring-[#C68B2C]/30 group-hover:bg-[#1E3A5F] transition-colors shrink-0">
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M6 8.5C6 7.12 7.12 6 8.5 6H17v23H8.5C7.12 29 6 27.88 6 26.5V8.5Z"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path
            d="M30 8.5C30 7.12 28.88 6 27.5 6H19v23h8.5c1.38 0 2.5-1.12 2.5-2.5V8.5Z"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path
            d="M18 10.5l1.3 2.8 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4L18 10.5Z"
            fill="currentColor"
          />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif-literary text-lg font-bold tracking-wider ${
              lightText ? "text-[#FAF6EE]" : "text-[#142642] dark:text-[#FAF6EE]"
            }`}
          >
            SALINTALA
          </span>
          <span
            className={`text-[10px] font-medium tracking-widest uppercase mt-0.5 ${
              lightText ? "text-[#E5A93C]" : "text-[#B4781A] dark:text-[#E5A93C]"
            }`}
          >
            Panitikang Pilipino
          </span>
        </span>
      )}
    </Link>
  );
}
