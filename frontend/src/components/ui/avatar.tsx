import { cn } from "../../lib/utils";

type AvatarProps = {
  name?: string;
  className?: string;
  online?: boolean;
  size?: "sm" | "md" | "lg";
};

const SIZE_CLASS: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
};

export function Avatar({ name, className, online, size = "md" }: AvatarProps) {
  const safeName = name?.trim() || "User";

  const initials = safeName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className={cn("relative inline-flex", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-full bg-brand/15 font-semibold text-brand",
          SIZE_CLASS[size],
        )}
      >
        {initials || "U"}
      </div>

      {online !== undefined && (
        <span
          className={cn(
            "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-card",
            online ? "bg-mint" : "bg-muted/50",
          )}
        />
      )}
    </div>
  );
}

