import { useEffect, useRef } from "react";
import { useLogs, useClearLogs, useCreateLog } from "@/hooks/use-logs";
import { TerminalHeader } from "@/components/TerminalHeader";
import { InputConsole } from "@/components/InputConsole";
import { LogEntry } from "@/components/LogEntry";
import { StatsPanel } from "@/components/StatsPanel";
import { Loader2, Trash2, Play } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Dashboard() {
  const { data: logs, isLoading, error } = useLogs();
  const clearLogs = useClearLogs();
  const createLog = useCreateLog();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new logs
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  // Simulate initial system boot log if empty
  useEffect(() => {
    if (logs && logs.length === 0 && !isLoading) {
      // Small timeout to prevent immediate flicker on fresh load
      const timer = setTimeout(() => {
        createLog.mutate({
          role: "system",
          content: "System initialized. Waiting for agent input...",
          metadata: { system_boot: true }
        });
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [logs?.length, isLoading]);

  return (
    <div className="min-h-screen flex flex-col bg-background font-mono relative overflow-hidden">
      {/* CRT Scanline Effect Overlay */}
      <div className="crt-scanline" />

      <TerminalHeader />

      <main className="flex-1 overflow-y-auto relative">
        <div className="max-w-4xl mx-auto px-4 py-8">
          
          <div className="flex justify-between items-end mb-6">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Play className="w-4 h-4 text-primary fill-primary animate-pulse" />
              Live Feed
            </h2>
            <button
              onClick={() => clearLogs.mutate()}
              disabled={clearLogs.isPending || !logs?.length}
              className="text-xs flex items-center gap-2 px-3 py-1.5 rounded bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/20 transition-all disabled:opacity-0"
            >
              {clearLogs.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
              Clear Logs
            </button>
          </div>

          <StatsPanel />

          {/* Terminal Output Area */}
          <div className="min-h-[400px] rounded-xl border border-border bg-card/30 backdrop-blur-sm relative shadow-2xl">
            {/* Window Controls Decoration */}
            <div className="absolute top-0 left-0 right-0 h-8 bg-muted/20 border-b border-border/50 flex items-center px-4 gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500/50" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
              <div className="w-3 h-3 rounded-full bg-green-500/50" />
              <div className="ml-4 text-[10px] text-muted-foreground uppercase tracking-widest">
                ~/agent/logs
              </div>
            </div>

            <div className="pt-10 p-4 space-y-2">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                  <span className="animate-pulse">Establishing secure connection...</span>
                </div>
              ) : error ? (
                <div className="p-4 border border-destructive/50 bg-destructive/10 text-destructive rounded-lg">
                  Error loading logs: {error.message}
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {logs?.map((log) => (
                    <LogEntry key={log.id} log={log} />
                  ))}
                </AnimatePresence>
              )}
              
              {!isLoading && logs?.length === 0 && (
                <div className="text-center py-20 text-muted-foreground opacity-50">
                  _ No activity detected
                </div>
              )}
              
              {/* Invisible element for auto-scroll */}
              <div ref={scrollRef} />
            </div>
          </div>
        </div>
      </main>

      <InputConsole />
    </div>
  );
}
