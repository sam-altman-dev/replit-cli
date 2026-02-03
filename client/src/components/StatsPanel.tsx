import { Activity, Database, Shield, Zap } from "lucide-react";

export function StatsPanel() {
  const stats = [
    { label: "Uptime", value: "48h 12m", icon: Activity, color: "text-green-500" },
    { label: "Memory", value: "1.2 GB", icon: Database, color: "text-blue-500" },
    { label: "Security", value: "Encrypted", icon: Shield, color: "text-purple-500" },
    { label: "Latency", value: "24ms", icon: Zap, color: "text-yellow-500" },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat, i) => (
        <div 
          key={i}
          className="bg-card/50 border border-border/50 p-4 rounded-lg flex items-center justify-between hover:border-primary/30 transition-colors group"
        >
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{stat.label}</p>
            <p className="font-mono text-lg font-bold group-hover:text-glow transition-all">{stat.value}</p>
          </div>
          <div className={`p-2 rounded-md bg-background border border-border/50 ${stat.color} group-hover:scale-110 transition-transform`}>
            <stat.icon className="w-5 h-5" />
          </div>
        </div>
      ))}
    </div>
  );
}
