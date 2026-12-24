import { useQuery } from "@tanstack/react-query";
import { Cpu, HardDrive, MemoryStick, Thermometer, Clock, Server, Wifi } from "lucide-react";
import { useLocation } from "wouter";
import { MetricCard, StatusIndicator } from "@/components/metric-card";
import { AreaChartCard, DonutChart, NetworkChart } from "@/components/charts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { SystemMetrics } from "@shared/schema";
import { useState, useEffect, useRef } from "react";

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatBytes(bytes: number): { value: number; unit: string } {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) {
    return { value: gb, unit: "GB" };
  }
  const mb = bytes / (1024 * 1024);
  return { value: mb, unit: "MB" };
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const [cpuHistory, setCpuHistory] = useState<{ time: string; value: number }[]>([]);
  const [rxHistory, setRxHistory] = useState<{ time: string; value: number }[]>([]);
  const [txHistory, setTxHistory] = useState<{ time: string; value: number }[]>([]);

  const { data: metrics, error } = useQuery<SystemMetrics>({
    queryKey: ["/api/system/metrics"],
    refetchInterval: 2000,
  });

  // A refetch briefly clears the error, so remember it until data arrives.
  const lastError = useRef<Error | null>(null);
  if (error) lastError.current = error;
  else if (metrics) lastError.current = null;
  const problem = lastError.current;

  useEffect(() => {
    if (metrics) {
      const time = new Date().toLocaleTimeString("en-US", { 
        hour12: false, 
        hour: "2-digit", 
        minute: "2-digit",
        second: "2-digit" 
      });

      setCpuHistory((prev) => {
        const next = [...prev, { time, value: metrics.cpu.usage }];
        return next.slice(-20);
      });

      setRxHistory((prev) => {
        const next = [...prev, { time, value: metrics.network.rxSpeed / 1024 }];
        return next.slice(-20);
      });

      setTxHistory((prev) => {
        const next = [...prev, { time, value: metrics.network.txSpeed / 1024 }];
        return next.slice(-20);
      });
    }
  }, [metrics]);

  if (problem?.message.startsWith("409")) {
    return (
      <div className="p-6 md:p-8 space-y-4 min-h-screen flex items-center justify-center">
        <div className="max-w-md w-full">
          <div className="bg-muted/40 border border-border/50 rounded-lg p-8 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-destructive/10 border border-destructive/30">
              <Server className="w-6 h-6 text-destructive" />
            </div>
            <div>
              <h2 className="text-lg font-semibold mb-2">Raspberry Pi Not Connected</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Configure and connect to your Raspberry Pi in settings to view real-time system metrics.
              </p>
            </div>
            <button
              onClick={() => navigate("/settings")}
              className="inline-flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
              data-testid="button-go-to-pi-settings"
            >
              Go to Pi Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (problem) {
    return (
      <div className="p-6 md:p-8 space-y-4">
        <div className="bg-destructive/10 border border-destructive/30 rounded-md p-4 text-center">
          <p className="text-destructive font-semibold">Failed to fetch system metrics</p>
          <p className="text-sm text-destructive/70 mt-1">{problem.message.replace(/^\d+: /, "")}</p>
        </div>
      </div>
    );
  }

  if (!metrics) {
    return <DashboardSkeleton />;
  }

  const memory = metrics?.memory ? formatBytes(metrics.memory.total) : { value: 0, unit: "GB" };
  const disk = metrics?.disk ? formatBytes(metrics.disk.total) : { value: 0, unit: "GB" };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95 p-6 md:p-8 space-y-10">
      <header className="space-y-4 animate-fade-in">
        <div>
          <h1 className="font-heading text-4xl md:text-5xl font-bold tracking-tight bg-gradient-to-r from-primary via-cyan-400 to-blue-400 bg-clip-text text-transparent pb-2">
            System Dashboard
          </h1>
          <div className="flex items-center gap-3 mt-3">
            <div className="h-1 w-12 bg-gradient-to-r from-primary to-cyan-400 rounded-full"></div>
            <p className="text-sm font-mono text-muted-foreground">
              Real-time monitoring • {metrics?.hostname || "Raspberry Pi"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 md:gap-6">
          <StatusIndicator status="online" label="CONNECTED" />
          <div className="flex items-center gap-2 text-sm font-mono text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-lg border border-border/50">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span>Uptime: {metrics?.uptime ? formatUptime(metrics.uptime) : "N/A"}</span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 animate-slide-up">
        <MetricCard
          title="CPU Usage"
          value={metrics?.cpu.usage?.toFixed(1) || "0"}
          unit="%"
          icon={Cpu}
          percentage={metrics?.cpu.usage || 0}
          subtitle={`${metrics.cpu.cores} cores${metrics.cpu.speed ? ` @ ${metrics.cpu.speed.toFixed(0)} MHz` : ""}`}
          color={metrics?.cpu.usage && metrics.cpu.usage > 80 ? "red" : "cyan"}
          testId="metric-cpu"
        />
        <MetricCard
          title="Temperature"
          value={metrics?.cpu.temperature && metrics.cpu.temperature > 0 ? metrics.cpu.temperature.toFixed(1) : "N/A"}
          unit={metrics?.cpu.temperature && metrics.cpu.temperature > 0 ? "°C" : ""}
          icon={Thermometer}
          percentage={Math.min((metrics?.cpu.temperature || 0) / 85 * 100, 100)}
          subtitle={
            metrics?.cpu.temperature && metrics.cpu.temperature > 0
              ? metrics.cpu.temperature > 70 ? "Warning: High temp" : metrics.cpu.temperature > 60 ? "Warm" : "Normal"
              : "Sensor unavailable"
          }
          color={metrics?.cpu.temperature && metrics.cpu.temperature > 70 ? "red" : metrics?.cpu.temperature && metrics.cpu.temperature > 60 ? "yellow" : "green"}
          testId="metric-temp"
        />
        <MetricCard
          title="Memory"
          value={metrics?.memory.percentage?.toFixed(1) || "0"}
          unit="%"
          icon={MemoryStick}
          percentage={metrics?.memory.percentage || 0}
          subtitle={`${formatBytes(metrics?.memory.used || 0).value.toFixed(1)} / ${memory.value.toFixed(1)} ${memory.unit}`}
          color={metrics?.memory.percentage && metrics.memory.percentage > 80 ? "red" : "magenta"}
          testId="metric-memory"
        />
        <MetricCard
          title="Disk"
          value={metrics?.disk.percentage?.toFixed(1) || "0"}
          unit="%"
          icon={HardDrive}
          percentage={metrics?.disk.percentage || 0}
          subtitle={`${formatBytes(metrics?.disk.used || 0).value.toFixed(1)} / ${disk.value.toFixed(1)} ${disk.unit}`}
          color={metrics?.disk.percentage && metrics.disk.percentage > 80 ? "red" : "yellow"}
          testId="metric-disk"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 animate-slide-up" style={{ animationDelay: "100ms" }}>
        <AreaChartCard
          title="CPU Usage Over Time"
          data={cpuHistory}
          color="hsl(180, 100%, 50%)"
          testId="chart-cpu"
        />
        <NetworkChart
          rxData={rxHistory}
          txData={txHistory}
          testId="chart-network"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-slide-up" style={{ animationDelay: "200ms" }}>
        <DonutChart
          title="Memory Usage"
          used={metrics?.memory.used ? metrics.memory.used / (1024 * 1024 * 1024) : 0}
          total={metrics?.memory.total ? metrics.memory.total / (1024 * 1024 * 1024) : 0}
          color="hsl(300, 100%, 60%)"
          testId="donut-memory"
        />
        <DonutChart
          title="Disk Usage"
          used={metrics?.disk.used ? metrics.disk.used / (1024 * 1024 * 1024) : 0}
          total={metrics?.disk.total ? metrics.disk.total / (1024 * 1024 * 1024) : 0}
          color="hsl(45, 100%, 55%)"
          testId="donut-disk"
        />
        <Card className="p-6 border-border/50 bg-gradient-to-br from-card/90 to-card/60 backdrop-blur-sm hover:shadow-lg transition-all duration-300 hover-elevate" data-testid="card-system-info">
          <h3 className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-5">
            System Information
          </h3>
          <div className="space-y-3">
            <InfoRow icon={Server} label="Hostname" value={metrics?.hostname || "N/A"} />
            <InfoRow icon={Cpu} label="Platform" value={metrics?.platform || "N/A"} />
            <InfoRow icon={Server} label="Kernel" value={metrics?.kernelVersion || "N/A"} />
            <InfoRow icon={Wifi} label="Network RX" value={`${((metrics?.network.rxSpeed || 0) / 1024).toFixed(2)} KB/s`} />
            <InfoRow icon={Wifi} label="Network TX" value={`${((metrics?.network.txSpeed || 0) / 1024).toFixed(2)} KB/s`} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof Server; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1 border-b border-border/30 last:border-0">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="w-3 h-3" />
        <span className="text-xs font-mono">{label}</span>
      </div>
      <span className="text-xs font-mono text-foreground truncate max-w-[150px]">{value}</span>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-6 border-border/50">
            <Skeleton className="h-4 w-24 mb-4" />
            <Skeleton className="h-8 w-16 mb-2" />
            <Skeleton className="h-2 w-full" />
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[...Array(2)].map((_, i) => (
          <Card key={i} className="p-6 border-border/50">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton className="h-[200px] w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}
