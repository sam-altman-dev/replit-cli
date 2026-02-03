import { Link } from "wouter";
import { AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4 font-mono">
      <div className="max-w-md w-full border border-destructive/30 bg-destructive/5 p-8 rounded-lg shadow-2xl relative overflow-hidden">
        
        <div className="absolute top-0 left-0 w-full h-1 bg-destructive/50" />
        
        <div className="flex flex-col items-center text-center space-y-6">
          <div className="p-4 rounded-full bg-destructive/10 border border-destructive/20 text-destructive animate-pulse">
            <AlertTriangle className="w-12 h-12" />
          </div>
          
          <div>
            <h1 className="text-4xl font-bold text-destructive mb-2">404</h1>
            <h2 className="text-xl font-semibold text-foreground">System Error</h2>
            <p className="mt-2 text-muted-foreground text-sm">
              The requested resource could not be located in the memory banks.
            </p>
          </div>

          <div className="w-full h-px bg-border/50" />

          <Link href="/" className="w-full py-3 px-4 rounded bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 hover:border-primary/50 transition-all text-sm font-bold tracking-wide uppercase">
            Return to Terminal
          </Link>
        </div>
      </div>
    </div>
  );
}
