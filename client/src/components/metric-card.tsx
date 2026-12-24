import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon: LucideIcon;
  percentage?: number;
  subtitle?: string;
  trend?: "up" | "down" | "stable";
  color?: "cyan" | "magenta" | "yellow" | "green" | "red";
  testId?: string;
}

const colorClasses = {
  cyan: {
    icon: "text-cyber-cyan",
    progress: "bg-cyber-cyan",
    glow: "shadow-neon-cyan",
  },
  magenta: {
    icon: "text-cyber-magenta",
    progress: "bg-cyber-magenta",
    glow: "shadow-neon-magenta",
  },
  yellow: {
    icon: "text-cyber-yellow",
    progress: "bg-cyber-yellow",
  },
  green: {
    icon: "text-primary",
    progress: "bg-primary",
    glow: "shadow-neon-green",
  },
  red: {
    icon: "text-destructive",
    progress: "bg-destructive",
  },
};

export function MetricCard({
  title,
  value,
  unit,
  icon: Icon,
  percentage,
  subtitle,
  color = "green",
  testId,
}: MetricCardProps) {
  const colors = colorClasses[color];

  return (
    <Card 
      className="p-6 border-border/30 bg-gradient-to-br from-card/90 to-card/70 hover:border-border/60 hover:bg-gradient-to-br hover:from-card/95 hover:to-card/80 transition-all duration-300 ease-out hover:shadow-lg hover:shadow-primary/10 backdrop-blur-sm animate-slide-up group"
      data-testid={testId}
    >
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="space-y-2 flex-1 min-w-0">
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground/70 group-hover:text-muted-foreground transition-colors">
            {title}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className={cn("text-3xl md:text-4xl font-mono font-bold transition-colors duration-200", colors.icon)}>
              {value}
            </span>
            {unit && (
              <span className="text-sm font-mono text-muted-foreground">{unit}</span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs font-mono text-muted-foreground/60 mt-1">{subtitle}</p>
          )}
        </div>
        <div className={cn("shrink-0 p-3 bg-gradient-to-br from-muted/80 to-muted/40 border border-border/30 group-hover:from-muted group-hover:to-muted/60 transition-all duration-300 rounded-md", colors.icon)}>
          <Icon className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" />
        </div>
      </div>

      {percentage !== undefined && (
        <div className="space-y-3">
          <div className="relative h-2 bg-muted/30 rounded-full overflow-hidden">
            <div 
              className={cn("h-full transition-all duration-500 ease-out", colors.progress)}
              style={{ width: `${percentage}%` }}
            />
          </div>
          <div className="flex justify-between text-xs font-mono text-muted-foreground/60">
            <span>0%</span>
            <span className={cn("font-semibold", colors.icon)}>{percentage.toFixed(1)}%</span>
            <span>100%</span>
          </div>
        </div>
      )}
    </Card>
  );
}

interface StatusIndicatorProps {
  status: "online" | "offline" | "warning";
  label?: string;
  showPulse?: boolean;
}

export function StatusIndicator({ status, label, showPulse = true }: StatusIndicatorProps) {
  const statusColors = {
    online: "bg-status-online",
    offline: "bg-status-offline",
    warning: "bg-status-away",
  };

  return (
    <div className="flex items-center gap-2">
      <span 
        className={cn(
          "w-2 h-2 rounded-full",
          statusColors[status],
          showPulse && status === "online" && "animate-pulse"
        )}
      />
      {label && (
        <span className="text-xs font-mono uppercase tracking-wider">
          {label}
        </span>
      )}
    </div>
  );
}
