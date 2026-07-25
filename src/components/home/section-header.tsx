import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeaderProps = {
  title: string;
  href?: string;
  linkLabel?: string;
  dir?: "rtl" | "ltr";
  className?: string;
  id?: string;
};

export function SectionHeader({
  title,
  href,
  linkLabel,
  dir = "rtl",
  className,
  id,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "mb-5 flex items-center justify-between gap-3 sm:mb-6",
        className,
      )}
    >
      <h2
        id={id}
        className="text-lg font-extrabold tracking-tight sm:text-xl"
      >
        {title}
      </h2>
      {href && linkLabel ? (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {linkLabel}
          <ArrowLeft
            className={cn("h-3.5 w-3.5", dir === "ltr" && "rotate-180")}
            aria-hidden
          />
        </Link>
      ) : null}
    </div>
  );
}
