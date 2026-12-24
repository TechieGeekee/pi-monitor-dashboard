import { useQuery } from "@tanstack/react-query";
import { Network, Wifi, ArrowDown, ArrowUp, RefreshCw, Globe } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NetworkChart } from "@/components/charts";
import { MetricCard } from "@/components/metric-card";
import type { NetworkConnection, SystemMetrics } from "@shared/schema";
import { useState, useEffect } from "react";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }
  return `${bytes} B`;
}

export default function NetworkPage() {
  const [rxHistory, setRxHistory] = useState<{ time: string; value: number }[]>([]);
  const [txHistory, setTxHistory] = useState<{ time: string; value: number }[]>([]);

  const { data: metrics, isLoading: metricsLoading } = useQuery<SystemMetrics>({
    queryKey: ["/api/system/metrics"],
    refetchInterval: 2000,
  });

  const { data: connections, isLoading: connectionsLoading, refetch } = useQuery<NetworkConnection[]>({
    queryKey: ["/api/system/network/connections"],
    refetchInterval: 10000,
  });

  useEffect(() => {
    if (metrics) {
      const time = new Date().toLocaleTimeString("en-US", { 
        hour12: false, 
        hour: "2-digit", 
        minute: "2-digit",
        second: "2-digit" 
      });

      setRxHistory((prev) => {
        const next = [...prev, { time, value: metrics.network.rxSpeed / 1024 }];
        return next.slice(-30);
      });

      setTxHistory((prev) => {
        const next = [...prev, { time, value: metrics.network.txSpeed / 1024 }];
        return next.slice(-30);
      });
    }
  }, [metrics]);

  if (metricsLoading && connectionsLoading) {
    return <NetworkSkeleton />;
  }

  return (
    <div className="p-4 md:p-6 space-y-6 bg-grid min-h-full">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Network className="w-8 h-8 text-primary" />
            Network Monitor
          </h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">
            {connections?.length || 0} active connections
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="font-mono"
          data-testid="button-refresh-network"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          [REFRESH]
        </Button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Download Speed"
          value={(metrics?.network.rxSpeed ? metrics.network.rxSpeed / 1024 : 0).toFixed(2)}
          unit="KB/s"
          icon={ArrowDown}
          color="cyan"
          subtitle="Current download rate"
          testId="metric-download"
        />
        <MetricCard
          title="Upload Speed"
          value={(metrics?.network.txSpeed ? metrics.network.txSpeed / 1024 : 0).toFixed(2)}
          unit="KB/s"
          icon={ArrowUp}
          color="magenta"
          subtitle="Current upload rate"
          testId="metric-upload"
        />
        <MetricCard
          title="Total Downloaded"
          value={formatBytes(metrics?.network.rxBytes || 0).split(" ")[0]}
          unit={formatBytes(metrics?.network.rxBytes || 0).split(" ")[1]}
          icon={Wifi}
          color="green"
          subtitle="Since last boot"
          testId="metric-total-rx"
        />
        <MetricCard
          title="Total Uploaded"
          value={formatBytes(metrics?.network.txBytes || 0).split(" ")[0]}
          unit={formatBytes(metrics?.network.txBytes || 0).split(" ")[1]}
          icon={Globe}
          color="yellow"
          subtitle="Since last boot"
          testId="metric-total-tx"
        />
      </div>

      <NetworkChart
        rxData={rxHistory}
        txData={txHistory}
        testId="chart-network-detail"
      />

      <Card className="border-border/50 bg-card/80" data-testid="card-connections">
        <div className="p-4 border-b border-border/50">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <Network className="w-4 h-4 text-primary" />
            Active Connections
          </h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead className="font-mono text-xs uppercase tracking-wider">Protocol</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Local Address</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Remote Address</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">State</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Process</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!connections || connections.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground font-mono">
                    No active connections found
                  </TableCell>
                </TableRow>
              ) : (
                connections.map((conn, index) => (
                  <TableRow 
                    key={index} 
                    className="border-border/30"
                    data-testid={`row-connection-${index}`}
                  >
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs uppercase">
                        {conn.protocol}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      <span className="text-primary">{conn.localAddress}</span>
                      <span className="text-muted-foreground">:{conn.localPort}</span>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {conn.remoteAddress ? (
                        <>
                          <span className="text-cyber-cyan">{conn.remoteAddress}</span>
                          <span className="text-muted-foreground">:{conn.remotePort}</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant="outline" 
                        className={`font-mono text-xs uppercase ${
                          conn.state === "ESTABLISHED" 
                            ? "text-status-online border-status-online/30" 
                            : conn.state === "LISTEN"
                            ? "text-status-away border-status-away/30"
                            : "text-muted-foreground"
                        }`}
                      >
                        {conn.state}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {conn.process || "Unknown"} ({conn.pid || "-"})
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function NetworkSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-32 mt-2" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-6 border-border/50">
            <Skeleton className="h-4 w-24 mb-4" />
            <Skeleton className="h-8 w-16 mb-2" />
            <Skeleton className="h-4 w-32" />
          </Card>
        ))}
      </div>
      <Card className="p-6 border-border/50">
        <Skeleton className="h-4 w-32 mb-4" />
        <Skeleton className="h-[200px] w-full" />
      </Card>
      <Card className="border-border/50">
        <div className="p-4 border-b border-border/50">
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
