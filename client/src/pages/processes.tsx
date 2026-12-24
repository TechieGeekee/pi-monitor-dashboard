import { useQuery, useMutation } from "@tanstack/react-query";
import { Activity, Search, RefreshCw, X, AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { ProcessInfo } from "@shared/schema";
import { useState } from "react";

export default function Processes() {
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const { data: processes, isLoading, refetch } = useQuery<ProcessInfo[]>({
    queryKey: ["/api/system/processes"],
    refetchInterval: 5000,
  });

  const killMutation = useMutation({
    mutationFn: async (pid: number) => {
      await apiRequest("POST", "/api/system/kill", { pid });
    },
    onSuccess: () => {
      toast({
        title: "Process Terminated",
        description: "The process has been successfully terminated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/system/processes"] });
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
        description: "Failed to terminate process. Permission denied or process not found.",
        variant: "destructive",
      });
    },
  });

  const filteredProcesses = processes?.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.pid.toString().includes(search) ||
    p.user.toLowerCase().includes(search.toLowerCase())
  ) || [];

  if (isLoading) {
    return <ProcessesSkeleton />;
  }

  return (
    <div className="p-4 md:p-6 space-y-6 bg-grid min-h-full">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Activity className="w-8 h-8 text-primary" />
            Process Monitor
          </h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">
            {processes?.length || 0} active processes
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="font-mono"
          data-testid="button-refresh-processes"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          [REFRESH]
        </Button>
      </header>

      <Card className="border-border/50 bg-card/80">
        <div className="p-4 border-b border-border/50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, PID, or user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 font-mono bg-background/50"
              data-testid="input-search-processes"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50">
                <TableHead className="font-mono text-xs uppercase tracking-wider">PID</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Name</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">User</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">CPU %</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">Memory %</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider">State</TableHead>
                <TableHead className="font-mono text-xs uppercase tracking-wider text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProcesses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground font-mono">
                    No processes found
                  </TableCell>
                </TableRow>
              ) : (
                filteredProcesses.map((process) => (
                  <TableRow 
                    key={process.pid} 
                    className="border-border/30 hover-elevate"
                    data-testid={`row-process-${process.pid}`}
                  >
                    <TableCell className="font-mono text-sm text-primary">
                      {process.pid}
                    </TableCell>
                    <TableCell className="font-mono text-sm max-w-[200px] truncate">
                      {process.name}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {process.user}
                    </TableCell>
                    <TableCell>
                      <span className={`font-mono text-sm ${process.cpu > 50 ? "text-destructive" : process.cpu > 20 ? "text-cyber-yellow" : "text-foreground"}`}>
                        {process.cpu.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={`font-mono text-sm ${process.memory > 50 ? "text-destructive" : process.memory > 20 ? "text-cyber-yellow" : "text-foreground"}`}>
                        {process.memory.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant="outline" 
                        className="font-mono text-xs uppercase"
                      >
                        {process.state}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            data-testid={`button-kill-${process.pid}`}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="border-destructive/50">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="flex items-center gap-2 font-heading">
                              <AlertTriangle className="w-5 h-5 text-destructive" />
                              Terminate Process
                            </AlertDialogTitle>
                            <AlertDialogDescription className="font-mono text-sm">
                              Are you sure you want to kill process{" "}
                              <span className="text-primary">{process.name}</span> (PID: {process.pid})?
                              This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="font-mono">[CANCEL]</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => killMutation.mutate(process.pid)}
                              className="bg-destructive text-destructive-foreground font-mono"
                            >
                              [TERMINATE]
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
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

function ProcessesSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-32 mt-2" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <Card className="border-border/50">
        <div className="p-4 border-b border-border/50">
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="p-4 space-y-3">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
