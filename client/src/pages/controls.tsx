import { useMutation, useQuery } from "@tanstack/react-query";
import { 
  Power, 
  RotateCcw, 
  Server, 
  Play, 
  Square, 
  RefreshCw,
  AlertTriangle,
  Zap
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { ServiceInfo } from "@shared/schema";

export default function Controls() {
  const { toast } = useToast();

  const { data: services, isLoading, refetch } = useQuery<ServiceInfo[]>({
    queryKey: ["/api/system/services"],
    refetchInterval: 10000,
  });

  const powerMutation = useMutation({
    mutationFn: async (action: "shutdown" | "reboot") => {
      await apiRequest("POST", `/api/system/${action}`);
    },
    onSuccess: (_, action) => {
      toast({
        title: action === "shutdown" ? "Shutting Down" : "Rebooting",
        description: `The system will ${action === "shutdown" ? "shut down" : "reboot"} shortly.`,
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "Your session expired. Please log in again.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to execute power command.",
        variant: "destructive",
      });
    },
  });

  const serviceMutation = useMutation({
    mutationFn: async ({ name, action }: { name: string; action: "start" | "stop" | "restart" }) => {
      await apiRequest("POST", "/api/system/service", { name, action });
    },
    onSuccess: (_, { name, action }) => {
      toast({
        title: "Service Command Sent",
        description: `${action.charAt(0).toUpperCase() + action.slice(1)}ing ${name}...`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/system/services"] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "Your session expired. Please log in again.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to execute service command.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <ControlsSkeleton />;
  }

  const runningServices = services?.filter((s) => s.status === "running").length || 0;

  return (
    <div className="p-4 md:p-6 space-y-6 bg-grid min-h-full">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Power className="w-8 h-8 text-primary" />
            System Controls
          </h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">
            Power management and service control
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="font-mono"
          data-testid="button-refresh-services"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          [REFRESH]
        </Button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6 border-destructive/30 bg-card/80 corner-brackets" data-testid="card-shutdown">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-destructive/20 border border-destructive/50 text-destructive">
              <Power className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-heading text-lg font-semibold">Shutdown</h3>
              <p className="text-sm font-mono text-muted-foreground mt-1 mb-4">
                Safely power off the Raspberry Pi. You will need physical access to turn it back on.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="destructive" 
                    className="font-mono"
                    disabled={powerMutation.isPending}
                    data-testid="button-shutdown"
                  >
                    <Power className="w-4 h-4 mr-2" />
                    [SHUTDOWN]
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="border-destructive/50">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2 font-heading text-destructive">
                      <AlertTriangle className="w-5 h-5" />
                      Confirm Shutdown
                    </AlertDialogTitle>
                    <AlertDialogDescription className="font-mono text-sm">
                      Are you sure you want to shut down the Raspberry Pi? 
                      You will need physical access to turn it back on.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="font-mono">[CANCEL]</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => powerMutation.mutate("shutdown")}
                      className="bg-destructive text-destructive-foreground font-mono"
                    >
                      [CONFIRM SHUTDOWN]
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </Card>

        <Card className="p-6 border-status-away/30 bg-card/80 corner-brackets" data-testid="card-reboot">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-status-away/20 border border-status-away/50 text-status-away">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-heading text-lg font-semibold">Reboot</h3>
              <p className="text-sm font-mono text-muted-foreground mt-1 mb-4">
                Restart the Raspberry Pi. The system will be unavailable for a few minutes.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    className="font-mono border-status-away/50 text-status-away"
                    disabled={powerMutation.isPending}
                    data-testid="button-reboot"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    [REBOOT]
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="border-status-away/50">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2 font-heading text-status-away">
                      <AlertTriangle className="w-5 h-5" />
                      Confirm Reboot
                    </AlertDialogTitle>
                    <AlertDialogDescription className="font-mono text-sm">
                      Are you sure you want to reboot the Raspberry Pi?
                      All running processes will be stopped.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="font-mono">[CANCEL]</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => powerMutation.mutate("reboot")}
                      className="bg-status-away text-black font-mono"
                    >
                      [CONFIRM REBOOT]
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </Card>
      </div>

      <Card className="border-border/50 bg-card/80" data-testid="card-services">
        <div className="p-4 border-b border-border/50 flex items-center justify-between gap-4 flex-wrap">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <Server className="w-4 h-4 text-primary" />
            System Services
          </h3>
          <span className="text-xs font-mono text-muted-foreground">
            {runningServices} / {services?.length || 0} running
          </span>
        </div>

        <div className="p-4 space-y-3">
          {!services || services.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground font-mono">
              No services found
            </p>
          ) : (
            services.map((service) => (
              <div
                key={service.name}
                className="flex items-center justify-between gap-4 p-3 border border-border/50 hover-elevate"
                data-testid={`service-${service.name}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${
                    service.status === "running" 
                      ? "bg-status-online animate-pulse" 
                      : service.status === "failed"
                      ? "bg-status-busy"
                      : "bg-status-offline"
                  }`} />
                  <div>
                    <p className="font-mono text-sm font-medium">{service.name}</p>
                    <p className="text-xs font-mono text-muted-foreground">
                      {service.enabled ? "Enabled" : "Disabled"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge 
                    variant="outline" 
                    className={`font-mono text-xs uppercase ${
                      service.status === "running" 
                        ? "text-status-online border-status-online/30" 
                        : service.status === "failed"
                        ? "text-status-busy border-status-busy/30"
                        : "text-muted-foreground"
                    }`}
                  >
                    {service.status}
                  </Badge>
                  <div className="flex gap-1">
                    {service.status !== "running" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => serviceMutation.mutate({ name: service.name, action: "start" })}
                        disabled={serviceMutation.isPending}
                        className="text-status-online"
                        data-testid={`button-start-${service.name}`}
                      >
                        <Play className="w-4 h-4" />
                      </Button>
                    )}
                    {service.status === "running" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => serviceMutation.mutate({ name: service.name, action: "stop" })}
                        disabled={serviceMutation.isPending}
                        className="text-status-busy"
                        data-testid={`button-stop-${service.name}`}
                      >
                        <Square className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => serviceMutation.mutate({ name: service.name, action: "restart" })}
                      disabled={serviceMutation.isPending}
                      className="text-status-away"
                      data-testid={`button-restart-${service.name}`}
                    >
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card className="p-4 border-primary/30 bg-card/80" data-testid="card-warning">
        <div className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-primary mt-0.5" />
          <div>
            <h4 className="font-heading font-semibold text-sm">Note</h4>
            <p className="text-xs font-mono text-muted-foreground mt-1">
              Power commands require sudo privileges. Service management may require additional configuration.
              On the Pi, the SSH user needs passwordless sudo for these to work.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ControlsSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...Array(2)].map((_, i) => (
          <Card key={i} className="p-6 border-border/50">
            <div className="flex items-start gap-4">
              <Skeleton className="w-12 h-12" />
              <div className="flex-1">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-4 w-full mt-2" />
                <Skeleton className="h-9 w-32 mt-4" />
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Card className="border-border/50">
        <div className="p-4 border-b border-border/50">
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
