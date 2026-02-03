import { motion } from "framer-motion";
import { type Log } from "@shared/schema";
import { format } from "date-fns";
import { User, Bot, Server, FileCode, TerminalSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogEntryProps {
  log: Log;
}

export function LogEntry({ log }: LogEntryProps) {
  const isAgent = log.role === "agent";
  const isUser = log.role === "user";
  const isSystem = log.role === "system";

  // Parse metadata safely
  const metadata = log.metadata as Record<string, any> | null;
  const isCommand = !!metadata?.command;
  const isFile = !!metadata?.file_path;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "group flex gap-4 p-4 rounded-lg border border-transparent transition-all duration-200",
        "hover:bg-muted/30 hover:border-border/50",
        isSystem && "opacity-75"
      )}
    >
      {/* Timestamp & Icon Column */}
      <div className="flex flex-col items-center gap-2 min-w-[3rem]">
        <div className={cn(
          "p-2 rounded-md shadow-lg",
          isAgent && "bg-primary/10 text-primary shadow-primary/10",
          isUser && "bg-secondary/10 text-secondary shadow-secondary/10",
          isSystem && "bg-muted text-muted-foreground"
        )}>
          {isAgent && <Bot className="w-4 h-4" />}
          {isUser && <User className="w-4 h-4" />}
          {isSystem && <Server className="w-4 h-4" />}
        </div>
        <span className="text-[10px] text-muted-foreground font-mono">
          {log.createdAt ? format(new Date(log.createdAt), "HH:mm:ss") : "--:--"}
        </span>
      </div>

      {/* Content Column */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className={cn(
            "text-xs font-bold uppercase tracking-wider",
            isAgent && "text-primary",
            isUser && "text-secondary",
            isSystem && "text-muted-foreground"
          )}>
            {log.role}
          </span>
          {isCommand && (
            <span className="flex items-center gap-1 text-[10px] bg-accent/10 text-accent px-1.5 py-0.5 rounded border border-accent/20">
              <TerminalSquare className="w-3 h-3" /> COMMAND EXEC
            </span>
          )}
          {isFile && (
            <span className="flex items-center gap-1 text-[10px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
              <FileCode className="w-3 h-3" /> FILE WRITE
            </span>
          )}
        </div>

        <div className="font-mono text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground/90">
          {log.content}
        </div>

        {/* Metadata Display */}
        {metadata && (Object.keys(metadata).length > 0) && (
          <div className="mt-2 p-3 bg-black/40 rounded border border-border/50 font-mono text-xs overflow-x-auto">
            {metadata.command && (
              <div className="flex gap-2">
                <span className="text-accent">$</span>
                <span className="text-accent/90">{metadata.command}</span>
              </div>
            )}
            {metadata.file_path && (
              <div className="flex gap-2 text-blue-400">
                <span>→</span>
                <span>{metadata.file_path}</span>
              </div>
            )}
            {/* Show other metadata if present and not handled above */}
            {Object.entries(metadata).map(([key, value]) => {
              if (key === 'command' || key === 'file_path') return null;
              return (
                <div key={key} className="text-muted-foreground">
                  <span className="opacity-50">{key}:</span> {String(value)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
