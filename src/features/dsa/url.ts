export function normalizeLeetcodeUrl(input: string): { url: string; slug: string } | null {
  try {
    const parsed = new URL(input.trim());
    const match = /^\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(?:.*)?$/i.exec(parsed.pathname + (parsed.pathname.endsWith('/') ? '' : '/'));
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'leetcode.com' || !match) return null;
    const slug = match[1]!.toLowerCase();
    return { url: `https://leetcode.com/problems/${slug}/`, slug };
  } catch {
    return null;
  }
}
