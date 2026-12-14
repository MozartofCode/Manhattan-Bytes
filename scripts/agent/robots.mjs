// Reads a site's robots.txt and answers one question: may we open this page? We ask for
// everyone's rules and for Claude's own, and the strictest answer wins.
export const AGENTS = ['*', 'ClaudeBot', 'Claude-User', 'anthropic-ai'];

export function parse(txt) {
  const groups = []; let g = null; let open = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!open) { g = { agents: [], rules: [] }; groups.push(g); open = true; } g.agents.push(m[2].toLowerCase()); }
    else if (g && (k === 'allow' || k === 'disallow')) { open = false; if (m[2]) g.rules.push({ allow: k === 'allow', path: m[2] }); }
    else open = false;
  }
  return groups;
}
const matches = (rule, path) => new RegExp(`^${rule.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')}`).test(path);
export function allowed(groups, url) {
  const u = new URL(url); const path = u.pathname + u.search;
  return AGENTS.every((a) => {
    const own = groups.filter((g) => g.agents.includes(a.toLowerCase()));
    const rules = (own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules).filter((r) => matches(r.path, path));
    // The longest matching rule decides, and a tie goes to "allow".
    const best = rules.sort((x, y) => y.path.length - x.path.length || Number(y.allow) - Number(x.allow))[0];
    return !best || best.allow;
  });
}
