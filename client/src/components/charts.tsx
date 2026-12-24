import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card } from "@/components/ui/card";

interface TimeSeriesData {
  time: string;
  value: number;
}

interface AreaChartCardProps {
  title: string;
  data: TimeSeriesData[];
  color?: string;
  unit?: string;
  testId?: string;
}

export function AreaChartCard({ 
  title, 
  data, 
  color = "hsl(165, 100%, 42%)",
  unit = "%",
  testId,
}: AreaChartCardProps) {
  // Titles contain spaces, which are not valid inside url(#...)
  const gradientId = `gradient-${title.replace(/\W+/g, "-")}`;
  return (
    <Card className="p-4 md:p-6 border-border/50 bg-card/80" data-testid={testId}>
      <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-4">
        {title}
      </h3>
      <div className="h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.4} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="time" 
              minTickGap={24}
              tick={{ fontSize: 10, fill: "hsl(180, 10%, 55%)", fontFamily: "JetBrains Mono" }}
              axisLine={{ stroke: "hsl(220, 15%, 15%)" }}
              tickLine={false}
            />
            <YAxis 
              tick={{ fontSize: 10, fill: "hsl(180, 10%, 55%)", fontFamily: "JetBrains Mono" }}
              axisLine={{ stroke: "hsl(220, 15%, 15%)" }}
              tickLine={false}
              domain={[0, 100]}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: "hsl(220, 15%, 8%)",
                border: "1px solid hsl(220, 15%, 15%)",
                borderRadius: "2px",
                fontFamily: "JetBrains Mono",
                fontSize: "12px",
              }}
              labelStyle={{ color: "hsl(180, 10%, 90%)" }}
              formatter={(value: number) => [`${value.toFixed(1)}${unit}`, title]}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

interface DonutChartProps {
  title: string;
  used: number;
  total: number;
  unit?: string;
  color?: string;
  testId?: string;
}

export function DonutChart({ 
  title, 
  used, 
  total, 
  unit = "GB",
  color = "hsl(165, 100%, 42%)",
  testId,
}: DonutChartProps) {
  const free = total - used;
  const percentage = total > 0 ? (used / total) * 100 : 0;
  
  const data = [
    { name: "Used", value: used },
    { name: "Free", value: free },
  ];

  return (
    <Card className="p-4 md:p-6 border-border/50 bg-card/80" data-testid={testId}>
      <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-4">
        {title}
      </h3>
      <div className="flex items-center gap-6">
        <div className="h-[120px] w-[120px] relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={35}
                outerRadius={50}
                dataKey="value"
                strokeWidth={0}
              >
                <Cell fill={color} />
                <Cell fill="hsl(220, 15%, 12%)" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-lg font-mono font-bold" style={{ color }}>
              {percentage.toFixed(0)}%
            </span>
          </div>
        </div>
        <div className="space-y-2 flex-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-muted-foreground">Used</span>
            <span className="text-sm font-mono font-bold" style={{ color }}>
              {used.toFixed(1)} {unit}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-muted-foreground">Free</span>
            <span className="text-sm font-mono text-foreground">
              {free.toFixed(1)} {unit}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-border/50 pt-2">
            <span className="text-xs font-mono text-muted-foreground">Total</span>
            <span className="text-sm font-mono text-foreground">
              {total.toFixed(1)} {unit}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

interface NetworkChartProps {
  rxData: TimeSeriesData[];
  txData: TimeSeriesData[];
  testId?: string;
}

export function NetworkChart({ rxData, txData, testId }: NetworkChartProps) {
  const combinedData = rxData.map((rx, i) => ({
    time: rx.time,
    rx: rx.value,
    tx: txData[i]?.value || 0,
  }));

  return (
    <Card className="p-4 md:p-6 border-border/50 bg-card/80" data-testid={testId}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          Network Traffic
        </h3>
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-cyber-cyan" />
            Download
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 bg-cyber-magenta" />
            Upload
          </span>
        </div>
      </div>
      <div className="h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={combinedData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <defs>
              <linearGradient id="gradientRx" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(180, 100%, 50%)" stopOpacity={0.4} />
                <stop offset="95%" stopColor="hsl(180, 100%, 50%)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradientTx" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(300, 100%, 60%)" stopOpacity={0.4} />
                <stop offset="95%" stopColor="hsl(300, 100%, 60%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="time" 
              minTickGap={24}
              tick={{ fontSize: 10, fill: "hsl(180, 10%, 55%)", fontFamily: "JetBrains Mono" }}
              axisLine={{ stroke: "hsl(220, 15%, 15%)" }}
              tickLine={false}
            />
            <YAxis 
              tick={{ fontSize: 10, fill: "hsl(180, 10%, 55%)", fontFamily: "JetBrains Mono" }}
              axisLine={{ stroke: "hsl(220, 15%, 15%)" }}
              tickLine={false}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: "hsl(220, 15%, 8%)",
                border: "1px solid hsl(220, 15%, 15%)",
                borderRadius: "2px",
                fontFamily: "JetBrains Mono",
                fontSize: "12px",
              }}
              labelStyle={{ color: "hsl(180, 10%, 90%)" }}
              formatter={(value: number, name: string) => [
                `${value.toFixed(2)} KB/s`,
                name === "rx" ? "Download" : "Upload"
              ]}
            />
            <Area
              type="monotone"
              dataKey="rx"
              stroke="hsl(180, 100%, 50%)"
              strokeWidth={2}
              fill="url(#gradientRx)"
            />
            <Area
              type="monotone"
              dataKey="tx"
              stroke="hsl(300, 100%, 60%)"
              strokeWidth={2}
              fill="url(#gradientTx)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
