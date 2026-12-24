import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState, type FormEvent } from "react";
import { 
  Terminal, 
  Cpu, 
  HardDrive, 
  Network, 
  Shield, 
  Activity,
  Power,
  Globe,
  Bell
} from "lucide-react";

function LoginForm() {
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    setIsPending(true);
    try {
      await apiRequest("POST", "/api/login", {
        username: data.get("username"),
        password: data.get("password"),
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^\d+: /, "") : "Login failed");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-sm mx-auto space-y-3 text-left">
      <Input
        name="username"
        placeholder="Username"
        aria-label="Username"
        autoComplete="username"
        required
        className="font-mono"
        data-testid="input-username"
      />
      <Input
        name="password"
        type="password"
        placeholder="Password"
        aria-label="Password"
        autoComplete="current-password"
        required
        className="font-mono"
        data-testid="input-password"
      />
      {error && (
        <p role="alert" className="text-sm font-mono text-destructive" data-testid="text-login-error">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full font-mono" disabled={isPending} data-testid="button-login">
        <Shield className="w-5 h-5 mr-2" />
        [AUTHENTICATE]
      </Button>
    </form>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-background bg-grid flex flex-col">
      <header className="border-b border-border/50 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/20 border border-primary/50 flex items-center justify-center">
              <Terminal className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-bold tracking-tight text-foreground">
                PI_CMD
              </h1>
              <p className="text-xs font-mono text-muted-foreground">v1.0.0</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/30 text-primary font-mono text-xs uppercase tracking-wider">
              <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
              System Ready
            </div>
            
            <h2 className="font-heading text-4xl md:text-6xl font-bold tracking-tight">
              <span className="text-foreground">Raspberry Pi</span>
              <br />
              <span className="text-primary glow-green">Command Center</span>
            </h2>
            
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto font-mono">
              Full system control and monitoring for your Raspberry Pi.
              Real-time metrics, process management, and remote access.
            </p>
          </div>

          <LoginForm />

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8">
            <FeatureCard 
              icon={Cpu} 
              title="CPU Monitor" 
              description="Real-time CPU usage and temperature"
            />
            <FeatureCard 
              icon={HardDrive} 
              title="Storage" 
              description="Disk space and memory tracking"
            />
            <FeatureCard 
              icon={Network} 
              title="Network" 
              description="Bandwidth and connections"
            />
            <FeatureCard 
              icon={Globe} 
              title="Websites" 
              description="Monitor hosted services"
            />
            <FeatureCard 
              icon={Activity} 
              title="Processes" 
              description="View and manage processes"
            />
            <FeatureCard 
              icon={Bell} 
              title="Alerts" 
              description="Discord threshold alerts"
            />
            <FeatureCard 
              icon={Power} 
              title="Controls" 
              description="Reboot and shutdown"
            />
            <FeatureCard 
              icon={Shield} 
              title="Secure" 
              description="Authentication required"
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-border/50 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 text-xs font-mono text-muted-foreground">
          <span>PI_CMD // CONTROL PANEL</span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            SELF-HOSTED
          </span>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ 
  icon: Icon, 
  title, 
  description 
}: { 
  icon: typeof Cpu; 
  title: string; 
  description: string;
}) {
  return (
    <Card className="p-4 border-border/50 bg-card/50 hover-elevate corner-brackets">
      <div className="space-y-2">
        <Icon className="w-6 h-6 text-primary" />
        <h3 className="font-heading font-semibold text-sm text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground font-mono">{description}</p>
      </div>
    </Card>
  );
}
