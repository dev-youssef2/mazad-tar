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
        "rounded-lg border px-3 py-2 text-sm font-medium",
        type === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
        type === "success" && "border-success/30 bg-success/10 text-success",
        type === "info" && "border-border bg-muted text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}
