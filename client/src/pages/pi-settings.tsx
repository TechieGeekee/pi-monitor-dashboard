import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader, Wifi, WifiOff, Trash2, Save, Bell, BellOff, Send, Cpu, Thermometer, HardDrive, MemoryStick } from "lucide-react";
import type { PublicPiConfig } from "@shared/schema";
import { SiDiscord } from "react-icons/si";

const piConfigSchema = z.object({
  host: z.string().min(1, "Host is required"),
  port: z.coerce.number().min(1).max(65535).default(22),
  username: z.string().min(1, "Username is required"),
  password: z.string().optional(),
  privateKey: z.string().optional(),
});

const alertSettingsSchema = z.object({
  discordWebhookUrl: z.string().optional(),
  alertsEnabled: z.boolean().default(false),
  cpuThreshold: z.number().min(50).max(100).default(90),
  memoryThreshold: z.number().min(50).max(100).default(85),
  diskThreshold: z.number().min(50).max(100).default(90),
  temperatureThreshold: z.number().min(50).max(100).default(75),
  cooldownMinutes: z.number().min(5).max(120).default(15),
});

type PiConfigForm = z.infer<typeof piConfigSchema>;
type AlertSettingsForm = z.infer<typeof alertSettingsSchema>;

interface AlertSettings {
  id: string;
  discordWebhookUrl?: string;
  alertsEnabled: boolean;
  cpuThreshold: number;
  memoryThreshold: number;
  diskThreshold: number;
  temperatureThreshold: number;
  cooldownMinutes: number;
  lastAlertSent?: string;
}

export default function PiSettings() {
  const { toast } = useToast();

  // Fetch current config
  const { data: config, isLoading } = useQuery<PublicPiConfig | null>({
    queryKey: ["/api/pi/config"],
  });

  // Fetch alert settings
  const { data: alertSettings } = useQuery<AlertSettings | null>({
    queryKey: ["/api/alerts/settings"],
  });

  // Connect mutation
  const connectMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/pi/connect", {});
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Connected to Raspberry Pi!" });
      queryClient.invalidateQueries({ queryKey: ["/api/pi/config"] });
      // The monitored machine may have changed
      queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/system/") });
    },
    onError: (error: any) => {
      toast({ description: error.message, variant: "destructive" });
    },
  });

  // Disconnect mutation
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/pi/disconnect", {});
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Disconnected from Raspberry Pi" });
      queryClient.invalidateQueries({ queryKey: ["/api/pi/config"] });
      // The monitored machine may have changed
      queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/system/") });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/pi/config", {});
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Configuration deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/pi/config"] });
      // The monitored machine may have changed
      queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/system/") });
      form.reset();
    },
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: PiConfigForm) => {
      const res = await apiRequest("POST", "/api/pi/config", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Configuration saved" });
      queryClient.invalidateQueries({ queryKey: ["/api/pi/config"] });
      // The monitored machine may have changed
      queryClient.removeQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/system/") });
    },
    onError: (error: any) => {
      toast({ description: error.message, variant: "destructive" });
    },
  });

  // Alert settings mutation
  const saveAlertsMutation = useMutation({
    mutationFn: async (data: AlertSettingsForm) => {
      const res = await apiRequest("POST", "/api/alerts/settings", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Alert settings saved" });
      queryClient.invalidateQueries({ queryKey: ["/api/alerts/settings"] });
    },
    onError: (error: any) => {
      toast({ description: error.message, variant: "destructive" });
    },
  });

  // Test webhook mutation
  const testWebhookMutation = useMutation({
    mutationFn: async (webhookUrl: string) => {
      const res = await apiRequest("POST", "/api/alerts/test", { webhookUrl });
      return res.json();
    },
    onSuccess: () => {
      toast({ description: "Test alert sent! Check your Discord channel." });
    },
    onError: (error: any) => {
      toast({ description: error.message || "Failed to send test alert", variant: "destructive" });
    },
  });

  const form = useForm<PiConfigForm>({
    resolver: zodResolver(piConfigSchema),
    defaultValues: {
      host: config?.host || "",
      port: config?.port ?? 22,
      username: config?.username || "",
      password: "",
      privateKey: "",
    },
    values: config
      ? {
          host: config.host,
          port: config.port ?? 22,
          username: config.username,
          password: "",
          privateKey: "",
        }
      : undefined,
  });

  const alertForm = useForm<AlertSettingsForm>({
    resolver: zodResolver(alertSettingsSchema),
    defaultValues: {
      discordWebhookUrl: alertSettings?.discordWebhookUrl || "",
      alertsEnabled: alertSettings?.alertsEnabled || false,
      cpuThreshold: alertSettings?.cpuThreshold || 90,
      memoryThreshold: alertSettings?.memoryThreshold || 85,
      diskThreshold: alertSettings?.diskThreshold || 90,
      temperatureThreshold: alertSettings?.temperatureThreshold || 75,
      cooldownMinutes: alertSettings?.cooldownMinutes || 15,
    },
    values: alertSettings
      ? {
          discordWebhookUrl: alertSettings.discordWebhookUrl || "",
          alertsEnabled: alertSettings.alertsEnabled,
          cpuThreshold: alertSettings.cpuThreshold,
          memoryThreshold: alertSettings.memoryThreshold,
          diskThreshold: alertSettings.diskThreshold,
          temperatureThreshold: alertSettings.temperatureThreshold,
          cooldownMinutes: alertSettings.cooldownMinutes,
        }
      : undefined,
  });

  const watchedWebhookUrl = alertForm.watch("discordWebhookUrl");

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-2xl">
      <header className="space-y-2 animate-fade-in">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Raspberry Pi Settings</h1>
        <p className="text-sm font-mono text-muted-foreground">
          Configure SSH connection to your Raspberry Pi for real-time monitoring
        </p>
      </header>

      {/* Connection Status */}
      {config && (
        <Card className="p-6 border-border/30 bg-gradient-to-br from-card/90 to-card/70 animate-slide-up">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-sm font-mono uppercase tracking-wider text-muted-foreground">
                Connection Status
              </p>
              <div className="flex items-center gap-2">
                {config.isConnected ? (
                  <>
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-base font-semibold">Connected</span>
                  </>
                ) : (
                  <>
                    <div className="w-2 h-2 bg-red-500 rounded-full" />
                    <span className="text-base font-semibold">Disconnected</span>
                  </>
                )}
              </div>
              {config.lastConnected && (
                <p className="text-xs text-muted-foreground/60 mt-2">
                  Last connected: {new Date(config.lastConnected).toLocaleString()}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {config.isConnected ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => disconnectMutation.mutate()}
                  disabled={disconnectMutation.isPending}
                  data-testid="button-disconnect-pi"
                >
                  {disconnectMutation.isPending ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <WifiOff className="w-4 h-4" />
                  )}
                  Disconnect
                </Button>
              ) : (
                <Button
                  onClick={() => connectMutation.mutate()}
                  disabled={connectMutation.isPending}
                  data-testid="button-connect-pi"
                >
                  {connectMutation.isPending ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wifi className="w-4 h-4" />
                  )}
                  Connect
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Configuration Form */}
      <Card className="p-6 border-border/30 bg-gradient-to-br from-card/90 to-card/70 animate-slide-up">
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => saveMutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
              name="host"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hostname or IP Address</FormLabel>
                  <FormControl>
                    <Input placeholder="192.168.1.100 or raspberrypi.local" {...field} data-testid="input-pi-host" />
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
                  <FormLabel>SSH Port</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="22" {...field} data-testid="input-pi-port" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input placeholder="pi" {...field} data-testid="input-pi-username" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password (or leave empty for key auth)</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder={config?.hasPassword ? "Saved (leave empty to keep)" : "••••••••"} {...field} data-testid="input-pi-password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="privateKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Private Key (PEM format, optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder={config?.hasPrivateKey ? "Saved (leave empty to keep)" : "-----BEGIN OPENSSH PRIVATE KEY-----"} {...field} data-testid="input-pi-key" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-2 pt-4">
              <Button
                type="submit"
                disabled={saveMutation.isPending || isLoading}
                data-testid="button-save-pi-config"
              >
                {saveMutation.isPending ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Configuration
              </Button>

              {config && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  data-testid="button-delete-pi-config"
                >
                  {deleteMutation.isPending ? <Loader className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Delete
                </Button>
              )}
            </div>
          </form>
        </Form>
      </Card>

      {/* Instructions */}
      <Card className="p-6 border-border/30 bg-card/50">
        <h3 className="text-sm font-mono uppercase tracking-wider text-muted-foreground mb-3">Setup Instructions</h3>
        <div className="space-y-2 text-xs text-muted-foreground/70">
          <p>1. Find your Pi's IP: Run <code className="bg-muted/30 px-2 py-1 rounded">hostname -I</code> on your Pi</p>
          <p>2. Enable SSH: <code className="bg-muted/30 px-2 py-1 rounded">sudo systemctl enable --now ssh</code></p>
          <p>3. Use the username you chose when flashing Raspberry Pi OS</p>
          <p>4. Use password OR SSH key for authentication</p>
          <p>5. Click "Connect" to establish SSH connection for real-time data</p>
        </div>
      </Card>

      {/* Discord Alerts Section */}
      <div className="pt-8 border-t border-border/30">
        <header className="space-y-2 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#5865F2]/15 border border-[#5865F2]/40 flex items-center justify-center rounded-md">
              <SiDiscord className="w-5 h-5 text-[#5865F2]" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Discord Alerts</h2>
              <p className="text-sm text-muted-foreground">Get notified when critical thresholds are exceeded</p>
            </div>
          </div>
        </header>

        <Card className="p-6 border-border/30 bg-gradient-to-br from-card/90 to-card/70 animate-slide-up">
          <Form {...alertForm}>
            <form onSubmit={alertForm.handleSubmit((data) => saveAlertsMutation.mutate(data))} className="space-y-6">
              {/* Enable Alerts Toggle */}
              <FormField
                control={alertForm.control}
                name="alertsEnabled"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border border-border/30 p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="flex items-center gap-2 text-base">
                        {field.value ? <Bell className="w-4 h-4 text-primary" /> : <BellOff className="w-4 h-4 text-muted-foreground" />}
                        Discord Alerts
                      </FormLabel>
                      <FormDescription>
                        Send alerts to Discord when thresholds are exceeded
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-alerts-enabled"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Discord Webhook URL */}
              <FormField
                control={alertForm.control}
                name="discordWebhookUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Discord Webhook URL</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input
                          placeholder="https://discord.com/api/webhooks/..."
                          {...field}
                          data-testid="input-discord-webhook"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={!watchedWebhookUrl || testWebhookMutation.isPending}
                        onClick={() => watchedWebhookUrl && testWebhookMutation.mutate(watchedWebhookUrl)}
                        data-testid="button-test-webhook"
                        title="Send test alert"
                      >
                        {testWebhookMutation.isPending ? (
                          <Loader className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                    <FormDescription>
                      Create a webhook in your Discord server settings
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Threshold Settings */}
              <div className="space-y-5 pt-4 border-t border-border/20">
                <h4 className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Alert Thresholds</h4>
                
                <FormField
                  control={alertForm.control}
                  name="cpuThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-cyan-400" />
                          CPU Usage
                        </FormLabel>
                        <span className="text-sm font-mono text-muted-foreground">{field.value}%</span>
                      </div>
                      <FormControl>
                        <Slider
                          min={50}
                          max={100}
                          step={5}
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          className="py-2"
                          data-testid="slider-cpu-threshold"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={alertForm.control}
                  name="memoryThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <MemoryStick className="w-4 h-4 text-fuchsia-400" />
                          Memory Usage
                        </FormLabel>
                        <span className="text-sm font-mono text-muted-foreground">{field.value}%</span>
                      </div>
                      <FormControl>
                        <Slider
                          min={50}
                          max={100}
                          step={5}
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          className="py-2"
                          data-testid="slider-memory-threshold"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={alertForm.control}
                  name="diskThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <HardDrive className="w-4 h-4 text-yellow-400" />
                          Disk Usage
                        </FormLabel>
                        <span className="text-sm font-mono text-muted-foreground">{field.value}%</span>
                      </div>
                      <FormControl>
                        <Slider
                          min={50}
                          max={100}
                          step={5}
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          className="py-2"
                          data-testid="slider-disk-threshold"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={alertForm.control}
                  name="temperatureThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <Thermometer className="w-4 h-4 text-red-400" />
                          Temperature
                        </FormLabel>
                        <span className="text-sm font-mono text-muted-foreground">{field.value}°C</span>
                      </div>
                      <FormControl>
                        <Slider
                          min={50}
                          max={100}
                          step={5}
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          className="py-2"
                          data-testid="slider-temp-threshold"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={alertForm.control}
                  name="cooldownMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel>Alert Cooldown</FormLabel>
                        <span className="text-sm font-mono text-muted-foreground">{field.value} min</span>
                      </div>
                      <FormControl>
                        <Slider
                          min={5}
                          max={120}
                          step={5}
                          value={[field.value]}
                          onValueChange={([value]) => field.onChange(value)}
                          className="py-2"
                          data-testid="slider-cooldown"
                        />
                      </FormControl>
                      <FormDescription>
                        Minimum time between alert notifications
                      </FormDescription>
                    </FormItem>
                  )}
                />
              </div>

              {/* Last Alert Sent */}
              {alertSettings?.lastAlertSent && (
                <p className="text-xs text-muted-foreground">
                  Last alert sent: {new Date(alertSettings.lastAlertSent).toLocaleString()}
                </p>
              )}

              <Button
                type="submit"
                disabled={saveAlertsMutation.isPending}
                className="w-full"
                data-testid="button-save-alert-settings"
              >
                {saveAlertsMutation.isPending ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Alert Settings
              </Button>
            </form>
          </Form>
        </Card>
      </div>
    </div>
  );
}
