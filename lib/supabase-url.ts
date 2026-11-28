/** Accepts "https://x.supabase.co", trailing slashes or a pasted Markdown link "[url](url)". */
export function normalizeSupabaseUrl(raw: string | undefined | null): string | undefined {
  const match = raw?.match(/https?:\/\/[^\s\]\)\[(]+/);
  return match ? match[0].replace(/\/+$/, "") : undefined;
}
