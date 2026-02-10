import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: number; positive: boolean };
  variant?: "default" | "accent" | "success" | "warning" | "info";
}

const variantStyles = {
  default: "border-border/50",
  accent: "border-l-4 border-l-accent",
  success: "border-l-4 border-l-success",
  warning: "border-l-4 border-l-warning",
  info: "border-l-4 border-l-info",
};

const iconVariantStyles = {
  default: "bg-secondary text-foreground",
  accent: "bg-accent/10 text-accent",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
};

const StatCard = ({ title, value, icon: Icon, description, trend, variant = "default" }: StatCardProps) => (
  <div className={cn("stat-card", variantStyles[variant])}>
    <div className="flex items-start justify-between">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
        {trend && (
          <p className={cn("text-xs font-medium", trend.positive ? "text-success" : "text-destructive")}>
            {trend.positive ? "↑" : "↓"} {Math.abs(trend.value)}% from last month
          </p>
        )}
      </div>
      <div className={cn("rounded-lg p-2.5", iconVariantStyles[variant])}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  </div>
);

export default StatCard;
