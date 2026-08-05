import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  variant?: "wordmark" | "full" | "icon";
  className?: string;
  priority?: boolean;
};

const assets = {
  wordmark: { src: "/brand/mazad-tar-wordmark-transparent.png", width: 760, height: 376, alt: "مزاد طار" },
  full: { src: "/brand/mazad-tar-logo-full-transparent.png", width: 900, height: 550, alt: "مزاد طار — قيمة تزداد مع كل مزايدة" },
  icon: { src: "/brand/mazad-tar-icon.png", width: 512, height: 512, alt: "مزاد طار" },
} as const;

export function BrandLogo({ variant = "wordmark", className, priority = false }: BrandLogoProps) {
  const asset = assets[variant];
  return <Image src={asset.src} width={asset.width} height={asset.height} alt={asset.alt} priority={priority} className={cn("select-none object-contain", className)} />;
}
