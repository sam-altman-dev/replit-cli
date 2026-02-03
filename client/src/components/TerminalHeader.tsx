import { Terminal, Cpu, Wifi } from "lucide-react";

export function TerminalHeader({ status = "online" }: { status?: "online" | "offline" | "busy" }) {
  return (
    <header className="border-b border-border/40 bg-background/50 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-md border border-primary/20 shadow-[0_0_15px_-3px_hsl(var(--primary)/0.3)]">
            <Terminal className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-wider text-foreground font-mono uppercase">
              OpenCode<span className="text-primary">_Agent</span>
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
              v2.4.0-rc // Autonomous Core
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 text-xs font-mono">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Cpu className="w-4 h-4" />
            <span>CPU: 12%</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full w-1/3 bg-secondary animate-pulse" />
            </div>
            <span>MEM: 34%</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-secondary/10 border border-secondary/20 text-secondary">
            <Wifi className="w-3 h-3" />
            <span className="uppercase">{status}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
