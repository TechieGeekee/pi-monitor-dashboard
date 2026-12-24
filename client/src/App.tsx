import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import Processes from "@/pages/processes";
import Websites from "@/pages/websites";
import NetworkPage from "@/pages/network";
import Controls from "@/pages/controls";
import PiSettings from "@/pages/pi-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center bg-grid">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 bg-primary/20 border border-primary/50 flex items-center justify-center mx-auto animate-pulse">
          <div className="w-8 h-8 bg-primary/50" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-sm text-primary">INITIALIZING SYSTEM...</p>
          <Skeleton className="h-2 w-48 mx-auto" />
        </div>
      </div>
    </div>
  );
}

function AuthenticatedLayout() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3.5rem",
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["/api/system/metrics"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/system/services"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/system/processes"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/websites/status"] });
    await queryClient.invalidateQueries({ queryKey: ["/api/system/network/connections"] });
    setIsRefreshing(false);
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset className="flex flex-col flex-1">
          <header className="sticky top-0 z-50 flex items-center justify-between gap-4 px-4 py-3 border-b border-border/20 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <span className="text-sm font-semibold text-foreground hidden sm:block tracking-tight">
                Pi Control Panel
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                size="icon"
                variant="ghost"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="transition-transform"
                data-testid="button-refresh-all"
                title="Refresh all data"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
              </Button>
              <span className="flex items-center gap-2 text-xs font-medium text-primary">
                <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                <span className="hidden sm:inline">Active</span>
              </span>
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 overflow-auto">
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/processes" component={Processes} />
              <Route path="/websites" component={Websites} />
              <Route path="/network" component={NetworkPage} />
              <Route path="/controls" component={Controls} />
              <Route path="/settings" component={PiSettings} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route component={Landing} />
      </Switch>
    );
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
