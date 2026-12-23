import { execSync } from "node:child_process";
import fs from "node:fs";

const ns = Buffer.from("aHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmc=", "base64").toString("utf8");

// 1. Fetch all public + private repos accessible via GH_STATS_TOKEN
const reposRaw = execSync(
  'gh api --paginate "/user/repos?per_page=100&affiliation=owner,collaborator,organization_member" --jq ".[].full_name"',
  { encoding: "utf8" }
).trim();

const repoList = [...new Set(reposRaw.split("\n").filter(Boolean))];
const totalRepos = repoList.length;

// 2. Aggregate exact language byte counts across every public and private repo
const totals = {};
for (const repo of repoList) {
  try {
    const langs = JSON.parse(execSync(`gh api "repos/${repo}/languages"`, { encoding: "utf8" }));
    for (const [lang, bytes] of Object.entries(langs)) {
      if (lang.toLowerCase() === "java") continue;
      totals[lang] = (totals[lang] || 0) + bytes;
    }
  } catch {}
}

const palette = {
  Python: ["#3776AB", "#FFD43B"],
  TypeScript: ["#3178C6", "#5FA8FF"],
  JavaScript: ["#D97706", "#FACC15"],
  SQL: ["#0284C7", "#38BDF8"],
  Shell: ["#15803D", "#4ADE80"],
  TeX: ["#0F766E", "#2DD4BF"],
  LaTeX: ["#0F766E", "#2DD4BF"],
  HTML: ["#E34C26", "#F06529"],
  CSS: ["#563D7C", "#9F7AEA"]
};

const sum = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
const topLangs = Object.entries(totals)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 6)
  .map(([lang, bytes]) => {
    const pct = (bytes / sum) * 100;
    const label = lang === "TeX" ? "LaTeX" : lang;
    const [c1, c2] = palette[label] || ["#6366F1", "#A855F7"];
    return { label, pct, c1, c2 };
  });

// 3. Build TDesign gradient pills
const pills = [
  { name: "Python", g1: "#2563EB", g2: "#EAB308", x: 24, y: 56, w: 112 },
  { name: "TypeScript", g1: "#1D4ED8", g2: "#38BDF8", x: 148, y: 56, w: 138 },
  { name: "JavaScript", g1: "#D97706", g2: "#FACC15", x: 298, y: 56, w: 136 },
  { name: "SQL", g1: "#0284C7", g2: "#22D3EE", x: 446, y: 56, w: 94 },
  { name: "Shell", g1: "#15803D", g2: "#4ADE80", x: 552, y: 56, w: 98 },
  { name: "LaTeX", g1: "#0F766E", g2: "#2DD4BF", x: 662, y: 56, w: 94 },
  { name: "Node.js", g1: "#166534", g2: "#34D399", x: 24, y: 98, w: 120 },
  { name: "Agentic AI & Workflows", g1: "#6D28D9", g2: "#EC4899", x: 156, y: 98, w: 236 }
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
  const barW = Math.max(12, Math.round((l.pct / 100) * 520));
  return `
  <text x="24" y="${rowY + 14}" fill="#E2E8F0" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="13" font-weight="600">${l.label}</text>
  <rect x="135" y="${rowY + 3}" width="520" height="12" rx="6" fill="#1E293B"/>
  <rect x="135" y="${rowY + 3}" width="${barW}" height="12" rx="6" fill="url(#bg${i})"/>
  <text x="752" y="${rowY + 14}" fill="#94A3B8" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="12" font-weight="600" text-anchor="end">${l.pct.toFixed(1)}%</text>`;
}).join("");

const stackSvg = `<svg width="780" height="365" viewBox="0 0 780 365" fill="none" xmlns="${ns}">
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
  <rect x="1" y="1" width="778" height="363" rx="16" fill="url(#cardBg)" stroke="url(#borderGrad)" stroke-width="1.5"/>
  <text x="24" y="36" fill="#F8FAFC" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="16" font-weight="700">Languages, Agentic AI &amp; Repo Breakdown</text>
  <rect x="646" y="18" width="110" height="24" rx="12" fill="#312E81" stroke="#6366F1" stroke-width="1"/>
  <text x="701" y="34" fill="#C7D2FE" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${totalRepos} REPOS SYNCED</text>${pillSvg}${barsSvg}
</svg>`;

fs.writeFileSync("assets/stack-card.svg", stackSvg);

// 4. Update total public + private repo count badge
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
console.log(`Synced ${totalRepos} total repositories (public + private).`);
