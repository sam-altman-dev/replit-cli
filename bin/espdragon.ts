#!/usr/bin/env -S node --no-warnings --loader tsx
/**
 * espdragon.ts
 *
 * Extended ESPDragon CLI:
 *  - Interactive Mode (Scopes, Wildcards, Domains)
 *  - Advanced Security Scanning (DNS Desync, Risks, Custom Actions)
 *  - LLM Integration (Ollama)
 *  - Safe/Exploit Code Generation
 */

import process from "node:process";
import fs from "node:fs";
import path from "node:path";
import dns from "node:dns/promises";
import net from "node:net";
import { spawnSync } from "node:child_process";
import inquirer from "inquirer";
import csv from "csv-parser";
import ora from "ora";

/* ---------- Colors & Helpers ---------- */
const BR = "\x1b[0m";
const BRIGHT_RED = "\x1b[1;91m";
const CYAN = "\x1b[36m";
const GREY = "\x1b[90m";
const BOLD = "\x1b[1m";
const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";

function red(text: string) { return `${BRIGHT_RED}${text}${BR}`; }
function cyan(text: string) { return `${CYAN}${text}${BR}`; }
function grey(text: string) { return `${GREY}${text}${BR}`; }
function yellow(text: string) { return `${YELLOW}${text}${BR}`; }
function green(text: string) { return `${GREEN}${text}${BR}`; }

/* ---------- Config ---------- */
const env = process.env;
const OLLAMA_PUBLIC_URL = env.OLLAMA_PUBLIC_URL || "http://127.0.0.1:11434"; // Default to local if not set
const OLLAMA_MODEL = env.OLLAMA_MODEL ?? "codegpt/replit-code-v1_5-3b";
const OLLAMA_API_PATH = env.OLLAMA_API_PATH ?? "/api/generate";

const DEFAULT_RESULTS_DIR = path.join(process.cwd(), ".espdragon");
const RESULTS_SUBDIR = "results";
const HISTORY_FILE = "history.json";
const VULNS_FILE = "vulnerabilities.json";

/* ---------- Workspace ---------- */
function ensureWorkspace(baseDir = DEFAULT_RESULTS_DIR) {
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
  const resultsDir = path.join(baseDir, RESULTS_SUBDIR);
  if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });
  const historyPath = path.join(baseDir, HISTORY_FILE);
  if (!fs.existsSync(historyPath)) fs.writeFileSync(historyPath, JSON.stringify([], null, 2));
  const vulnsPath = path.join(baseDir, VULNS_FILE);
  if (!fs.existsSync(vulnsPath)) fs.writeFileSync(vulnsPath, JSON.stringify([], null, 2));
  return { baseDir, resultsDir, historyPath, vulnsPath };
}

/* ---------- Network Scanning ---------- */
async function resolveDNS(hostname: string) {
  try {
    const ips = await dns.lookup(hostname, { all: true });
    return ips.map(a => a.address);
  } catch (err) {
    return { error: String(err) };
  }
}

async function checkDNSDesync(hostname: string) {
    // Basic conceptual check: resolve from different perspectives (simulated here by checking consistency)
    // In a real scenario, this would involve query manipulation or timing attacks.
    // For this tool, we'll ask the LLM to analyze potential desync based on DNS records.
    try {
        const aRecords = await dns.resolve4(hostname).catch(() => []);
        const aaaaRecords = await dns.resolve6(hostname).catch(() => []);
        const cname = await dns.resolveCname(hostname).catch(() => []);
        
        return {
            vulnerable: false, // Default assumption
            details: { aRecords, aaaaRecords, cname },
            note: "Basic DNS record consistency check. LLM analysis recommended for advanced desync detection."
        };
    } catch (e) {
        return { vulnerable: false, error: String(e) };
    }
}

async function detectWAF(headers: Record<string, string>, body: string) {
  const wafs = [
    { name: "Cloudflare", pattern: /cloudflare/i, header: "server" },
    { name: "Akamai", pattern: /akamai/i, header: "server" },
    { name: "Imperva", pattern: /imperva/i, header: "x-cdn" },
    { name: "AWS WAF", pattern: /awselb/i, header: "server" },
  ];

  for (const waf of wafs) {
    if (headers[waf.header]?.match(waf.pattern) || body.match(waf.pattern)) {
      return waf.name;
    }
  }
  return "None detected";
}

async function httpProbe(urlStr: string, timeout = 8000) {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    const res = await fetch(urlStr, { method: "GET", signal: controller.signal });
    clearTimeout(id);
    const headers: Record<string,string> = {};
    res.headers.forEach((v,k) => headers[k] = v);
    const bodyText = await res.text();
    const textPreview = bodyText.slice(0, 5000);
    const waf = await detectWAF(headers, bodyText);
    
    return {
      status: res.status,
      statusText: res.statusText,
      headers,
      bodyPreview: textPreview,
      waf
    };
  } catch (err) {
    return { error: String(err) };
  }
}

/* ---------- LLM Interaction ---------- */
async function callOllama(prompt: string) {
    if (!OLLAMA_PUBLIC_URL) {
      return { ok: false, error: "OLLAMA_PUBLIC_URL not set" };
    }
    try {
      const base = new URL(OLLAMA_PUBLIC_URL);
      const full = new URL(OLLAMA_API_PATH, base);
      // if (OLLAMA_MODEL) full.searchParams.set("model", OLLAMA_MODEL);
      const payload = {
        prompt,
        max_tokens: 2048,
        model: OLLAMA_MODEL,
        temperature: 0.3,
        stream: false
      };
      
      const res = await fetch(full.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      return { ok: res.ok, status: res.status, result: json.response || json };
    } catch (err) {
      return { ok: false, status: 500, error: String(err) };
    }
  }

async function analyzeRisksAndSecurity(target: string, scanData: any) {
    const prompt = `
      TARGET: ${target}
      SCAN DATA: ${JSON.stringify(scanData, null, 2)}
      
      TASK: 
      1. Analyze the scan data for security risks (SQLi, XSS, RCE, DNS Desync, Misconfigurations).
      2. Analyze for advanced threats like HTTP Request Smuggling or Cache Poisoning potential based on headers.
      3. Suggest 3 specific "custom algorithm actions" or Python scripts to verify these risks.
      
      OUTPUT FORMAT (JSON):
      {
        "risks": [
           { "type": "High/Medium/Low", "name": "...", "description": "..." }
        ],
        "dns_desync_analysis": "...",
        "custom_actions": [
           { "name": "...", "code_description": "..." }
        ]
      }
    `;
    const res = await callOllama(prompt);
    return res.ok ? res.result : "LLM Analysis Failed";
}

async function analyzeZeroDay(scanData: any) {
  const prompt = `
    Analyze the following security scan data for potential zero-day vulnerabilities.
    Data: ${JSON.stringify(scanData, null, 2)}
    
    Identify:
    1. Unusual header patterns
    2. Version mismatches
    3. Potential RCE/SQLi/XSS vectors
    4. Exploitability score (0-10)
    
    Output in JSON format with fields: 'vulnerabilities' (array of objects with type, name, description, confidence), 'analysis', 'exploitability_score'.
  `;
  
  const res = await callOllama(prompt);
  return res.ok ? res.result : null;
}

async function createExploit(vulnDescription: string, target: string) {
  const prompt = `
    Based on this vulnerability: "${vulnDescription}" on target "${target}", create a functional Python exploit script.
    Ensure the script uses the 'requests' library and handles common WAF bypass techniques.
    Include comments explaining each step.
    
    ONLY output the Python code block.
  `;
  
  const res = await callOllama(prompt);
  return res.ok ? res.result : "# Failed to generate exploit code";
}

async function generateCustomCode(actionName: string, target: string) {
    const prompt = `
      Generate a Python script using 'requests' to test for: "${actionName}" on target "${target}".
      Include error handling and comments. 
      Output ONLY the code block.
    `;
    const res = await callOllama(prompt);
    return res.ok ? res.result : "# Failed to generate code";
}

/* ---------- Interactive Logic ---------- */
async function readCsvTargets(filePath: string): Promise<string[]> {
    return new Promise((resolve) => {
        const targets: string[] = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row: any) => {
                // Heuristic to find URL/Domain column
                const val = row['identifier'] || row['url'] || row['domain'] || row['target'] || Object.values(row)[0];
                if (val && typeof val === 'string' && (val.includes('.') || val.includes('http'))) {
                    targets.push(val);
                }
            })
            .on('end', () => {
                resolve(targets);
            })
            .on('error', () => resolve([]));
    });
}

async function interactiveMode() {
    const targets: Set<string> = new Set();
    const { baseDir, resultsDir } = ensureWorkspace();

    console.log(red(`${BOLD}ESPDRAGON - Interactive Security Scanner${BR}`));
    console.log(grey(`Results will be saved to: ${resultsDir}`));

    let adding = true;
    while (adding) {
        const answers = await inquirer.prompt([
            {
                type: 'list',
                name: 'inputType',
                message: 'Add targets via:',
                choices: [
                    'CSV',
                    'Wildcard Domain (e.g., *.example.com)',
                    'Single Domain/URL',
                    new inquirer.Separator(),
                    'SAVE'
                ]
            }
        ]);

        if (answers.inputType === 'SAVE') {
            adding = false;
        } else if (answers.inputType === 'CSV') {
            // List CSV files in current dir
            const files = fs.readdirSync('.').filter(f => f.endsWith('.csv'));
            if (files.length === 0) {
                console.log(yellow("No CSV files found in current directory."));
                continue;
            }
            const { file } = await inquirer.prompt([{
                type: 'list',
                name: 'file',
                message: 'Select CSV file:',
                choices: files
            }]);
            const loaded = await readCsvTargets(file);
            loaded.forEach(t => targets.add(t));
            console.log(green(`Loaded ${loaded.length} targets.`));

        } else if (answers.inputType === 'Wildcard Domain (e.g., *.example.com)') {
            const { wildcard } = await inquirer.prompt([{
                type: 'input',
                name: 'wildcard',
                message: 'Enter wildcard domain:'
            }]);
            // Mock expansion for now, usually requires subfinder/amass
            console.log(yellow(`[Note] Wildcard expansion requires external tools. Adding root domain '${wildcard.replace('*.', '')}' for now.`));
            targets.add(wildcard.replace('*.', ''));

        } else if (answers.inputType === 'Single Domain/URL') {
            const { domain } = await inquirer.prompt([{
                type: 'input',
                name: 'domain',
                message: 'Enter domain or URL:'
            }]);
            targets.add(domain);
        }
        
        console.log(cyan(`Current target count: ${targets.size}`));
    }

    if (targets.size === 0) {
        console.log(red("No targets selected. Exiting."));
        return;
    }

    // Processing Phase
    console.log(cyan(`\nStarting analysis on ${targets.size} targets...\n`));

    for (const target of targets) {
        const spinner = ora(`Scanning ${target}...`).start();
        
        // 1. Basic Scan
        let normalized = target;
        if (!target.startsWith('http')) normalized = 'https://' + target; // Default to https
        
        const httpRes = await httpProbe(normalized);
        let urlObj;
        try {
            urlObj = new URL(normalized);
        } catch (e) {
            spinner.fail(`Invalid URL: ${target}`);
            continue;
        }
        const dnsRes = await resolveDNS(urlObj.hostname);
        const dnsDesync = await checkDNSDesync(urlObj.hostname);

        const scanData = {
            target,
            http: httpRes,
            dns: dnsRes,
            dnsDesync
        };

        // 2. Risk Analysis
        spinner.text = `Analyzing risks for ${target} (Ollama)...`;
        const analysisRaw = await analyzeRisksAndSecurity(target, scanData);
        let analysis: any;
        try {
             // Attempt to parse if it's a JSON string, otherwise use raw
             if (typeof analysisRaw === 'string' && (analysisRaw.trim().startsWith('{'))) {
                 analysis = JSON.parse(analysisRaw);
             } else {
                 analysis = { raw_analysis: analysisRaw };
             }
        } catch (e) {
            analysis = { raw_analysis: analysisRaw };
        }

        // 3. Zero-Day & Exploit Analysis
        spinner.text = `Hunting for Zero-Days on ${target} (Ollama)...`;
        const zeroDayRaw = await analyzeZeroDay(scanData);
        let zeroDayAnalysis: any;
        try {
             if (typeof zeroDayRaw === 'string' && (zeroDayRaw.trim().startsWith('{'))) {
                 zeroDayAnalysis = JSON.parse(zeroDayRaw);
             } else {
                 zeroDayAnalysis = { analysis: zeroDayRaw, vulnerabilities: [] };
             }
        } catch (e) {
            zeroDayAnalysis = { analysis: zeroDayRaw, vulnerabilities: [] };
        }
        
        spinner.succeed(`Finished ${target}`);

        // Output Report
        console.log(grey(`\n--- Report for ${target} ---`));
        console.log(`WAF: ${httpRes.waf || 'None'}`);
        
        if (analysis.risks) {
            console.log(red(`Risks Identified:`));
            analysis.risks.forEach((r: any) => {
                console.log(`- [${r.type}] ${r.name}: ${r.description}`);
            });
        }
        
        if (zeroDayAnalysis.vulnerabilities && zeroDayAnalysis.vulnerabilities.length > 0) {
            console.log(red(`\n[CRITICAL] Potential Zero-Day Vulnerabilities:`));
            for (const vuln of zeroDayAnalysis.vulnerabilities) {
                console.log(red(`- ${vuln.name} (Confidence: ${vuln.confidence})`));
                console.log(grey(`  ${vuln.description}`));
                
                // Save confirmed vulnerability
                const vulnEntry = { 
                    target, 
                    ...vuln, 
                    timestamp: new Date().toISOString() 
                };
                const vulnsPath = path.join(resultsDir, VULNS_FILE);
                const arr = fs.existsSync(vulnsPath) ? JSON.parse(fs.readFileSync(vulnsPath, "utf8")) : [];
                arr.push(vulnEntry);
                fs.writeFileSync(vulnsPath, JSON.stringify(arr, null, 2));

                // Auto-generate AND EXECUTE exploit
                console.log(yellow(`  -> Crafting exploit for ${vuln.name}...`));
                const exploitCode = await createExploit(vuln.description, target);
                
                const safeTargetName = target.replace(/[^a-z0-9]/gi, '_');
                const exploitPy = path.join(resultsDir, `${safeTargetName}_exploit.py`);
                const cleanExploit = (exploitCode as string).replace(/```python/g, '').replace(/```/g, '');
                fs.writeFileSync(exploitPy, cleanExploit);
                
                console.log(green(`  -> Executing exploit for ${target}...`));
                try {
                    const result = spawnSync("python3", [exploitPy], { encoding: "utf8", timeout: 30000 });
                    console.log(cyan("Exploit Output:"));
                    console.log(result.stdout || result.stderr || "No output");
                } catch (e) {
                    console.log(red(`Exploit execution failed: ${e}`));
                }
            }
        }

        // Auto-execute Custom Actions
        if (analysis.custom_actions && Array.isArray(analysis.custom_actions)) {
            for (const action of analysis.custom_actions) {
                console.log(yellow(`\nExecuting Custom Action: ${action.name} for ${target}...`));
                const code = await generateCustomCode(action.name, target);
                const cleanCode = (code as string).replace(/```python/g, '').replace(/```/g, '');
                
                const actionFile = path.join(resultsDir, `${target.replace(/[^a-z0-9]/gi, '_')}_${action.name.replace(/\s/g, '_')}.py`);
                fs.writeFileSync(actionFile, cleanCode);
                
                try {
                    const result = spawnSync("python3", [actionFile], { encoding: "utf8", timeout: 30000 });
                    console.log(cyan(`Action Output [${action.name}]:`));
                    console.log(result.stdout || result.stderr || "No output");
                } catch (e) {
                    console.log(red(`Action ${action.name} failed: ${e}`));
                }
            }
        }
        console.log("\n");
    }
}

/* ---------- Entry Point ---------- */
if (import.meta.url === `file://${process.argv[1]}`) {
    interactiveMode().catch(err => {
        console.error(red("Fatal Error:"), err);
    });
}
