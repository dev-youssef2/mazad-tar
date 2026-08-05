import { cn } from "@/lib/utils";

export function AuthMessage({
  type,
  children,
}: {
  type: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-[1rem] border px-4 py-3 text-sm font-medium shadow-sm",
        type === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
        type === "success" && "border-success/30 bg-success/10 text-success",
        type === "info" && "border-border/70 bg-card/80 text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}
