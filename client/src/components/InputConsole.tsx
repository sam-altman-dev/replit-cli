import { useState } from "react";
import { Send, Terminal } from "lucide-react";
import { useRunAgent } from "@/hooks/use-logs";

export function InputConsole() {
  const [input, setInput] = useState("");
  const runAgent = useRunAgent();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    runAgent.mutate(input);
    setInput("");
  };

  return (
    <div className="sticky bottom-0 bg-background/80 backdrop-blur-xl border-t border-border p-4 pb-6">
      <div className="max-w-4xl mx-auto">
        <form 
          onSubmit={handleSubmit}
          className="relative group rounded-xl bg-card border border-border shadow-2xl overflow-hidden focus-within:ring-2 focus-within:ring-primary/50 focus-within:border-primary transition-all duration-300"
        >
          <div className="flex items-center">
            <div className="pl-4 pr-2 text-muted-foreground">
              <Terminal className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter command or message... (prefix with ! for direct shell)"
              disabled={runAgent.isPending}
              className="w-full bg-transparent py-4 px-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              disabled={!input.trim() || runAgent.isPending}
              className="mr-2 p-2 rounded-lg text-primary hover:bg-primary/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          
          {/* Decorative scanline inside input */}
          <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 group-focus-within:opacity-100 transition-opacity" />
        </form>
        
        <div className="mt-2 flex justify-between px-2 text-[10px] text-muted-foreground font-mono uppercase tracking-wider">
          <span>System Ready</span>
          <span>Press Enter to Send</span>
        </div>
      </div>
    </div>
  );
}
