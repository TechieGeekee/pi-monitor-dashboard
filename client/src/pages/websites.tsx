import { useQuery, useMutation } from "@tanstack/react-query";
import { Globe, Plus, RefreshCw, ExternalLink, Trash2, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { WebsiteStatus, MonitoredWebsite } from "@shared/schema";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const addWebsiteSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  port: z.coerce.number().optional(),
});

type AddWebsiteForm = z.infer<typeof addWebsiteSchema>;

export default function Websites() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();

  const form = useForm<AddWebsiteForm>({
    resolver: zodResolver(addWebsiteSchema),
    defaultValues: {
      name: "",
      url: "",
      port: undefined,
    },
  });

  const { data: websites, isLoading, refetch } = useQuery<WebsiteStatus[]>({
    queryKey: ["/api/websites/status"],
    refetchInterval: 30000,
  });

  const addMutation = useMutation({
    mutationFn: async (data: AddWebsiteForm) => {
      await apiRequest("POST", "/api/websites", data);
    },
    onSuccess: () => {
      toast({
        title: "Website Added",
        description: "The website has been added to monitoring.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/websites/status"] });
      setIsDialogOpen(false);
      form.reset();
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
        description: "Failed to add website.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/websites/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Website Removed",
        description: "The website has been removed from monitoring.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/websites/status"] });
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
        description: "Failed to remove website.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AddWebsiteForm) => {
    addMutation.mutate(data);
  };

  if (isLoading) {
    return <WebsitesSkeleton />;
  }

  const onlineCount = websites?.filter((w) => w.status === "online").length || 0;
  const offlineCount = websites?.filter((w) => w.status === "offline").length || 0;

  return (
    <div className="p-4 md:p-6 space-y-6 bg-grid min-h-full">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Globe className="w-8 h-8 text-primary" />
            Website Monitor
          </h1>
          <p className="text-sm font-mono text-muted-foreground mt-1">
            <span className="text-status-online">{onlineCount} online</span>
            {offlineCount > 0 && (
              <span className="text-status-busy"> / {offlineCount} offline</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="font-mono"
            data-testid="button-refresh-websites"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            [REFRESH]
          </Button>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="font-mono" data-testid="button-add-website">
                <Plus className="w-4 h-4 mr-2" />
                [ADD]
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-heading">Add Website</DialogTitle>
                <DialogDescription className="font-mono text-sm">
                  Add a new website to monitor.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs uppercase">Name</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="My Website" 
                            className="font-mono"
                            data-testid="input-website-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs uppercase">URL</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="https://example.com" 
                            className="font-mono"
                            data-testid="input-website-url"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="port"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-mono text-xs uppercase">Port (Optional)</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            type="number"
                            placeholder="8080" 
                            className="font-mono"
                            data-testid="input-website-port"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button 
                      type="submit" 
                      className="font-mono"
                      disabled={addMutation.isPending}
                      data-testid="button-submit-website"
                    >
                      {addMutation.isPending ? "[ADDING...]" : "[ADD WEBSITE]"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      {websites?.length === 0 ? (
        <Card className="p-8 border-border/50 bg-card/80 text-center">
          <Globe className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-heading text-lg mb-2">No Websites Monitored</h3>
          <p className="text-sm font-mono text-muted-foreground mb-4">
            Add your first website to start monitoring.
          </p>
          <Button onClick={() => setIsDialogOpen(true)} className="font-mono">
            <Plus className="w-4 h-4 mr-2" />
            [ADD WEBSITE]
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {websites?.map((website) => (
            <WebsiteCard 
              key={website.id} 
              website={website} 
              onDelete={() => deleteMutation.mutate(website.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function WebsiteCard({ 
  website, 
  onDelete 
}: { 
  website: WebsiteStatus; 
  onDelete: () => void;
}) {
  const StatusIcon = website.status === "online" 
    ? CheckCircle 
    : website.status === "warning" 
    ? AlertCircle 
    : XCircle;

  const statusColors = {
    online: "text-status-online border-status-online/30",
    offline: "text-status-busy border-status-busy/30",
    warning: "text-status-away border-status-away/30",
  };

  return (
    <Card 
      className="p-4 border-border/50 bg-card/80 corner-brackets"
      data-testid={`card-website-${website.id}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 border ${statusColors[website.status]}`}>
            <StatusIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-heading font-semibold truncate max-w-[150px]">
              {website.name}
            </h3>
            <p className="text-xs font-mono text-muted-foreground truncate max-w-[150px]">
              {website.url}
            </p>
          </div>
        </div>
        <Badge 
          variant="outline" 
          className={`font-mono text-xs uppercase ${statusColors[website.status]}`}
        >
          {website.status}
        </Badge>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">Response Time</span>
          <span className={website.responseTime > 1000 ? "text-status-away" : "text-foreground"}>
            {website.responseTime}ms
          </span>
        </div>
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-muted-foreground">Last Checked</span>
          <span className="text-foreground">
            {new Date(website.lastChecked).toLocaleTimeString()}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 font-mono text-xs"
          asChild
        >
          <a href={website.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-3 h-3 mr-1" />
            [OPEN]
          </a>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              data-testid={`button-delete-website-${website.id}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="font-heading">Remove Website</AlertDialogTitle>
              <AlertDialogDescription className="font-mono text-sm">
                Are you sure you want to remove "{website.name}" from monitoring?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="font-mono">[CANCEL]</AlertDialogCancel>
              <AlertDialogAction
                onClick={onDelete}
                className="bg-destructive text-destructive-foreground font-mono"
              >
                [REMOVE]
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Card>
  );
}

function WebsitesSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-32 mt-2" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="p-4 border-border/50">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10" />
                <div>
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-3 w-32 mt-1" />
                </div>
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-16 w-full" />
          </Card>
        ))}
      </div>
    </div>
  );
}
