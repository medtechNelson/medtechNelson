import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ns = "http://www.w3.org/2000/svg";
const repoSet = new Set();

function addRepos(cmd) {
  try {
    const out = execSync(cmd, { encoding: "utf8" }).trim();
    for (const line of out.split("\n")) {
      const r = line.trim();
      if (r && !r.endsWith("-old")) repoSet.add(r);
    }
  } catch {}
}

addRepos('gh api --paginate "/user/repos?per_page=100&type=all" --jq ".[] | select(.archived == false) | .full_name"');
addRepos('gh api --paginate "/orgs/Kripset/repos?per_page=100&type=all" --jq ".[] | select(.archived == false) | .full_name"');

const repoList = [...repoSet];
const totalRepos = repoList.length;

let totalCommits = 0;
for (const repo of repoList) {
  try {
    const hdrs = execSync(`gh api -i "repos/${repo}/commits?per_page=1"`, { encoding: "utf8" });
    const m = hdrs.match(/page=(\d+)>; rel="last"/);
    if (m) totalCommits += parseInt(m[1], 10);
    else if (hdrs.includes("200 OK")) totalCommits += 1;
  } catch {}
}

const extMap = {
  ".py": "Python", ".pyw": "Python",
  ".rs": "Rust",
  ".ts": "TypeScript", ".tsx": "TypeScript",
  ".js": "JavaScript", ".jsx": "JavaScript", ".mjs": "JavaScript", ".cjs": "JavaScript",
  ".sql": "PLpgSQL/SQL", ".pgsql": "PLpgSQL/SQL",
  ".mmd": "Mermaid", ".mermaid": "Mermaid",
  ".asl": "ASL",
  ".sh": "Shell", ".bash": "Shell", ".zsh": "Shell",
  ".tex": "LaTeX", ".sty": "LaTeX", ".bib": "LaTeX"
};
const ignoreDirs = new Set([".git", "node_modules", ".next", "dist", "build", "__pycache__", ".venv", "venv", ".lake", "target"]);
const totals = {};

function walkLocal(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoreDirs.has(entry.name)) walkLocal(path.join(dir, entry.name));
    } else {
      const lang = extMap[path.extname(entry.name).toLowerCase()];
      if (lang) {
        try {
          totals[lang] = (totals[lang] || 0) + fs.statSync(path.join(dir, entry.name)).size;
        } catch {}
      }
    }
  }
}

const projectsRoot = "/Users/medtechnelson/Projects";
for (const repo of repoList) {
  const shortName = repo.split("/")[1];
  if (shortName.toLowerCase() === "medtechnelson") continue;
  const localMatch = fs.existsSync(projectsRoot)
    ? fs.readdirSync(projectsRoot).find(d => d.toLowerCase() === shortName.toLowerCase() && fs.existsSync(path.join(projectsRoot, d, ".git")))
    : null;

  if (localMatch) {
    walkLocal(path.join(projectsRoot, localMatch));
  } else {
    try {
      const langs = JSON.parse(execSync(`gh api "repos/${repo}/languages"`, { encoding: "utf8" }));
      for (const [lang, bytes] of Object.entries(langs)) {
        let label = lang === "TeX" ? "LaTeX" : lang;
        if (label === "PLpgSQL" || label === "SQL") label = "PLpgSQL/SQL";
        if (["Python", "Rust", "TypeScript", "JavaScript", "PLpgSQL/SQL", "Mermaid", "ASL", "Shell", "LaTeX"].includes(label)) {
          totals[label] = (totals[label] || 0) + bytes;
        }
      }
    } catch {}
  }
}

const palette = {
  Python: ["#3776AB", "#FFD43B"],
  Rust: ["#C2410C", "#FB923C"],
  TypeScript: ["#3178C6", "#5FA8FF"],
  JavaScript: ["#D97706", "#FACC15"],
  "PLpgSQL/SQL": ["#0284C7", "#38BDF8"],
  Mermaid: ["#DB2777", "#F472B6"],
  ASL: ["#7C3AED", "#C084FC"],
  Shell: ["#15803D", "#4ADE80"],
  LaTeX: ["#0F766E", "#2DD4BF"]
};

const sum = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
const topLangs = Object.entries(totals)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 7)
  .map(([label, bytes]) => {
    const pct = (bytes / sum) * 100;
    const [c1, c2] = palette[label] || ["#6366F1", "#A855F7"];
    return { label, pct, c1, c2 };
  });

const pills = [
  { name: "Python", g1: "#2563EB", g2: "#EAB308", x: 24, y: 56, w: 94 },
  { name: "Rust", g1: "#C2410C", g2: "#FB923C", x: 128, y: 56, w: 78 },
  { name: "TypeScript", g1: "#1D4ED8", g2: "#38BDF8", x: 216, y: 56, w: 118 },
  { name: "PLpgSQL/SQL", g1: "#0284C7", g2: "#22D3EE", x: 344, y: 56, w: 128 },
  { name: "Mermaid", g1: "#DB2777", g2: "#F472B6", x: 482, y: 56, w: 96 },
  { name: "ASL", g1: "#7C3AED", g2: "#C084FC", x: 588, y: 56, w: 72 },
  { name: "LaTeX", g1: "#0F766E", g2: "#2DD4BF", x: 670, y: 56, w: 86 },
  { name: "JavaScript", g1: "#D97706", g2: "#FACC15", x: 24, y: 98, w: 112 },
  { name: "Shell", g1: "#15803D", g2: "#4ADE80", x: 146, y: 98, w: 80 },
  { name: "Node.js", g1: "#166534", g2: "#34D399", x: 236, y: 98, w: 98 },
  { name: "Agentic AI & Workflows", g1: "#6D28D9", g2: "#EC4899", x: 344, y: 98, w: 224 }
];

const pillDefs = pills.map((p, i) => `
    <linearGradient id="pg${i}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.g1}"/>
      <stop offset="100%" stop-color="${p.g2}"/>
    </linearGradient>`).join("");

const pillSvg = pills.map((p, i) => `
  <rect x="${p.x}" y="${p.y}" width="${p.w}" height="32" rx="8" fill="url(#pg${i})"/>
  <text x="${p.x + p.w / 2}" y="${p.y + 21}" fill="#FFFFFF" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="13" font-weight="700" text-anchor="middle">${p.name.replace(/&/g, "&amp;")}</text>`).join("");

const barDefs = topLangs.map((l, i) => `
    <linearGradient id="bg${i}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${l.c1}"/>
      <stop offset="100%" stop-color="${l.c2}"/>
    </linearGradient>`).join("");

const barsSvg = topLangs.map((l, i) => {
  const rowY = 158 + i * 32;
  const barW = Math.max(12, Math.round((l.pct / 100) * 510));
  return `
  <text x="24" y="${rowY + 14}" fill="#E2E8F0" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="13" font-weight="600">${l.label}</text>
  <rect x="145" y="${rowY + 3}" width="510" height="12" rx="6" fill="#1E293B"/>
  <rect x="145" y="${rowY + 3}" width="${barW}" height="12" rx="6" fill="url(#bg${i})"/>
  <text x="752" y="${rowY + 14}" fill="#94A3B8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="600" text-anchor="end">${l.pct.toFixed(1)}%</text>`;
}).join("");

const cardH = 168 + topLangs.length * 32;
const pillLabel = `${totalRepos} REPOS · ${totalCommits} COMMITS`;
const pillW = Math.max(145, pillLabel.length * 7 + 20);
const pillX = 756 - pillW;

const stackSvg = `<svg width="780" height="${cardH}" viewBox="0 0 780 ${cardH}" fill="none" xmlns="${ns}">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="55%" stop-color="#111827"/>
      <stop offset="100%" stop-color="#1E1B4B"/>
    </linearGradient>
    <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.55"/>
      <stop offset="50%" stop-color="#8B5CF6" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#EC4899" stop-opacity="0.55"/>
    </linearGradient>${pillDefs}${barDefs}
  </defs>
  <rect x="1" y="1" width="778" height="${cardH - 2}" rx="16" fill="url(#cardBg)" stroke="url(#borderGrad)" stroke-width="1.5"/>
  <text x="24" y="36" fill="#F8FAFC" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="16" font-weight="700">Languages, Agentic AI &amp; Repo Breakdown</text>
  <rect x="${pillX}" y="18" width="${pillW}" height="24" rx="12" fill="#312E81" stroke="#6366F1" stroke-width="1"/>
  <text x="${pillX + pillW / 2}" y="34" fill="#C7D2FE" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${pillLabel}</text>${pillSvg}${barsSvg}
</svg>`;

fs.writeFileSync("assets/stack-card.svg", stackSvg);

const countStr = String(totalRepos);
const leftW = 86;
const rightW = Math.max(28, countStr.length * 9 + 14);
const totalW = leftW + rightW;

const badgeSvg = `<svg xmlns="${ns}" width="${totalW}" height="20" viewBox="0 0 ${totalW} 20">
  <rect width="${leftW}" height="20" fill="#1E293B"/>
  <rect x="${leftW}" width="${rightW}" height="20" fill="#3178C6"/>
  <text x="${leftW / 2}" y="14" fill="#F8FAFC" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">Repositories</text>
  <text x="${leftW + rightW / 2}" y="14" fill="#FFFFFF" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${countStr}</text>
</svg>`;

fs.writeFileSync("assets/repos-badge.svg", badgeSvg);
console.log(`✅ Active Repos: ${totalRepos} | Total Commits: ${totalCommits}`);
console.log("Languages:", topLangs.map(l => `${l.label}: ${l.pct.toFixed(1)}%`).join(" | "));
