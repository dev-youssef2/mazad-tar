import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  className,
  actions,
}: {
  title: string;
  description?: string;
  className?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col gap-4 rounded-[1.35rem] border border-border/70 bg-card/80 px-5 py-5 shadow-[0_16px_40px_-28px_rgba(15,23,42,0.24)] sm:flex-row sm:items-end sm:justify-between sm:px-6",
        className,
      )}
    >
      <div className="space-y-2">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
