import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/brand-logo";

export function EmptyState({
  title,
  description,
  icon,
  className,
  children,
  role,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  role?: React.AriaRole;
}) {
  return (
    <div
      role={role}
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed bg-gradient-to-br from-card via-card to-primary/5 px-6 py-10 text-center shadow-sm before:absolute before:-end-12 before:-top-12 before:h-36 before:w-36 before:rounded-full before:bg-primary/5 sm:py-12",
        className,
      )}
    >
      {icon ? <div className="relative mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">{icon}</div> : <BrandLogo variant="icon" className="relative mb-4 h-14 w-14 rounded-2xl shadow-sm" />}
      <h3 className="relative text-lg font-extrabold">{title}</h3>
      {description ? (
        <p className="relative mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      ) : null}
      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}
