import { storage } from "./storage";
import * as fs from "fs/promises";
import * as path from "path";
import { exec, spawn } from "child_process";
import { promisify } from "util";
import * as readline from "readline";

const execAsync = promisify(exec);

// Configuration for Local LLM
const LLM_API_URL = process.env.LLM_API_URL || "http://localhost:11434/v1/chat/completions";
const MODEL_NAME = process.env.MODEL_NAME || "replit-code-v1-3b";

// CLI mode flag - when true, skip DB logging
let cliMode = false;

async function log(role: string, content: string, metadata?: any) {
  const prefix = role === "user" ? "\x1b[32m" : role === "agent" ? "\x1b[36m" : "\x1b[90m";
  const reset = "\x1b[0m";
  console.log(`${prefix}[${role.toUpperCase()}]${reset} ${content}`);
  
  if (!cliMode) {
    try {
      await storage.createLog({ role, content, metadata });
    } catch (e) {
      // Ignore DB errors in CLI mode
    }
  }
}

// Execute shell commands
export async function executeShell(command: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  await log("system", `Executing: ${command}`, { command });
  
  try {
    const { stdout, stderr } = await execAsync(command, {
      timeout: 60000, // 60 second timeout
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });
    
    if (stdout) await log("system", `stdout:\n${stdout}`, { type: "stdout" });
    if (stderr) await log("system", `stderr:\n${stderr}`, { type: "stderr" });
    
    return { stdout, stderr, exitCode: 0 };
  } catch (error: any) {
    const stdout = error.stdout || "";
    const stderr = error.stderr || error.message;
    await log("system", `Command failed: ${stderr}`, { type: "error", exitCode: error.code });
    return { stdout, stderr, exitCode: error.code || 1 };
  }
}

// Read file contents
async function readFile(filePath: string): Promise<string> {
  try {
    const content = await fs.readFile(filePath, "utf-8");
    await log("system", `Read file: ${filePath} (${content.length} bytes)`, { file: filePath });
    return content;
  } catch (error) {
    await log("system", `Failed to read file: ${filePath}`, { file: filePath, error: (error as Error).message });
    throw error;
  }
}

// Write file contents
async function writeFile(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(filePath, content);
  await log("agent", `Wrote file: ${filePath} (${content.length} bytes)`, { file: filePath });
}

// List directory
async function listDir(dirPath: string): Promise<string[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const result = entries.map(e => e.isDirectory() ? `${e.name}/` : e.name);
  await log("system", `Listed ${dirPath}: ${result.length} entries`, { dir: dirPath });
  return result;
}

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  await log("system", "Calling LLM...", { model: MODEL_NAME });

  try {
    const response = await fetch(LLM_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API Error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error) {
    await log("system", `LLM Connection Failed: ${(error as Error).message}`);
    return mockResponse(userPrompt);
  }
}

function mockResponse(prompt: string): string {
  const lowerPrompt = prompt.toLowerCase();
  
  if (lowerPrompt.includes("ls") || lowerPrompt.includes("list")) {
    return "I'll list the files for you.\n```bash\nls -la\n```";
  }
  if (lowerPrompt.includes("cat") || lowerPrompt.includes("read")) {
    return "I can read files. Which file would you like me to read?\n```bash\ncat package.json\n```";
  }
  if (lowerPrompt.includes("curl") || lowerPrompt.includes("fetch") || lowerPrompt.includes("http")) {
    return "I'll fetch that URL for you.\n```bash\ncurl -s https://httpbin.org/get\n```";
  }
  if (lowerPrompt.includes("install") || lowerPrompt.includes("pkg") || lowerPrompt.includes("npm")) {
    return "I can install packages.\n```bash\nnpm list --depth=0\n```";
  }
  if (lowerPrompt.includes("hello")) {
    return "Hello! I'm your autonomous coding agent. I can:\n- Run shell commands (ls, cat, curl, wget, etc.)\n- Write and execute code\n- Read and modify files\n\nWhat would you like me to do?";
  }
  if (lowerPrompt.includes("script") || lowerPrompt.includes("code")) {
    return "Here's a simple script:\n```javascript\nconsole.log('Hello from the agent!');\n```";
  }
  
  return "I understand. Please ensure a local LLM is running for full capabilities. For now, I can execute shell commands directly. Try: 'run ls -la' or 'run cat package.json'";
}

// Extract and execute code blocks or shell commands from LLM response
async function processResponse(response: string): Promise<void> {
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  let match;

  while ((match = codeBlockRegex.exec(response)) !== null) {
    const lang = (match[1] || "").trim().toLowerCase();
    const code = match[2].trim();

    if (lang === "bash" || lang === "sh" || lang === "shell" || lang === "") {
      // Execute shell commands
      await executeShell(code);
    } else if (lang === "typescript" || lang === "ts") {
      const fileName = `generated_${Date.now()}.ts`;
      await writeFile(fileName, code);
      await log("agent", `Executing TypeScript: ${fileName}`);
      await executeShell(`npx tsx ${fileName}`);
    } else if (lang === "javascript" || lang === "js") {
      const fileName = `generated_${Date.now()}.js`;
      await writeFile(fileName, code);
      await log("agent", `Executing JavaScript: ${fileName}`);
      await executeShell(`node ${fileName}`);
    } else if (lang === "python" || lang === "py") {
      const fileName = `generated_${Date.now()}.py`;
      await writeFile(fileName, code);
      await log("agent", `Executing Python: ${fileName}`);
      await executeShell(`python3 ${fileName}`);
    } else {
      await log("agent", `Skipped execution for language: ${lang}`);
    }
  }
}

// Main agent function
export async function runAgent(prompt: string): Promise<string> {
  await log("user", prompt);

  // Direct command execution (bypass LLM for shell commands)
  if (prompt.startsWith("!") || prompt.startsWith("run ")) {
    const cmd = prompt.startsWith("!") ? prompt.slice(1) : prompt.slice(4);
    const result = await executeShell(cmd.trim());
    return result.stdout || result.stderr;
  }

  const SYSTEM_PROMPT = `You are an autonomous coding agent using the ${MODEL_NAME} model.
You have access to a Linux shell and can execute commands.

Available tools:
- Shell commands: ls, cat, curl, wget, grep, find, etc.
- Package management: npm, pip, apt-get (if available)
- File operations: read, write, create directories
- Code execution: Node.js, Python, TypeScript

When you want to execute a command, wrap it in a code block:
\`\`\`bash
command here
\`\`\`

When you want to write code, use appropriate language tags:
\`\`\`javascript
// code here
\`\`\`

Be helpful, concise, and always explain what you're doing.`;

  const response = await callLLM(SYSTEM_PROMPT, prompt);
  await log("agent", response);

  await processResponse(response);
  
  return response;
}

// Interactive CLI REPL
async function runInteractiveCLI(): Promise<void> {
  cliMode = true;
  
  console.log("\x1b[36m╔════════════════════════════════════════════════════════════╗\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    \x1b[1m🤖 Autonomous Coding Agent\x1b[0m                              \x1b[36m║\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    Model: " + MODEL_NAME.padEnd(48) + "\x1b[36m║\x1b[0m");
  console.log("\x1b[36m╠════════════════════════════════════════════════════════════╣\x1b[0m");
  console.log("\x1b[36m║\x1b[0m  Commands:                                                 \x1b[36m║\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    !<cmd>     Execute shell command directly              \x1b[36m║\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    run <cmd>  Execute shell command directly              \x1b[36m║\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    <prompt>   Ask the agent                               \x1b[36m║\x1b[0m");
  console.log("\x1b[36m║\x1b[0m    exit       Quit                                        \x1b[36m║\x1b[0m");
  console.log("\x1b[36m╚════════════════════════════════════════════════════════════╝\x1b[0m");
  console.log("");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const prompt = () => {
    rl.question("\x1b[32m❯ \x1b[0m", async (input) => {
      const trimmed = input.trim();
      
      if (!trimmed) {
        prompt();
        return;
      }
      
      if (trimmed === "exit" || trimmed === "quit" || trimmed === "q") {
        console.log("\x1b[90mGoodbye!\x1b[0m");
        rl.close();
        process.exit(0);
      }
      
      if (trimmed === "clear" || trimmed === "cls") {
        console.clear();
        prompt();
        return;
      }
      
      if (trimmed === "help") {
        console.log("\x1b[36mCommands:\x1b[0m");
        console.log("  !ls -la        Execute shell command");
        console.log("  run curl URL   Execute shell command");
        console.log("  write a script Ask the agent to write code");
        console.log("  exit           Quit the agent");
        console.log("");
        prompt();
        return;
      }

      try {
        await runAgent(trimmed);
      } catch (error) {
        console.error("\x1b[31mError:\x1b[0m", (error as Error).message);
      }
      
      console.log("");
      prompt();
    });
  };

  prompt();
}

// CLI Entrypoint
import { fileURLToPath } from "url";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === "-i" || args[0] === "--interactive") {
    // Interactive mode
    runInteractiveCLI();
  } else {
    // Single command mode
    cliMode = true;
    const prompt = args.join(" ");
    runAgent(prompt).then(() => process.exit(0)).catch(e => {
      console.error(e);
      process.exit(1);
    });
  }
}
