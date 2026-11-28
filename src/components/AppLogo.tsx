import Image from "next/image";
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
      <span className="flex h-10 w-10 items-center justify-center rounded-full overflow-hidden bg-[#0F1D33] shadow-sm ring-1 ring-[#C68B2C]/45 group-hover:scale-105 transition-transform shrink-0">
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
