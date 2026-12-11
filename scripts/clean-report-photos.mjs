import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || process.env.ECOPULSE_DEMO_MODE === "1") {
  console.error("Photo cleanup requires a durable Supabase configuration outside demo mode.");
  process.exit(1);
}

async function cleanup() {
  const sb = createClient(url, key, { auth: { persistSession: false } });
  for (;;) {
    const { data: retired, error } = await sb.rpc("retire_eco_photos");
    if (error) throw new Error("Could not enqueue expired photos.");
    if (retired < 100) break;
  }
  let removed = 0;
  for (;;) {
    const { data, error } = await sb.from("report_photo_removals").select("bucket,object_path")
      .order("queued_at").order("bucket").order("object_path").limit(100);
    if (error) throw new Error("Could not read the photo cleanup queue.");
    if (!data.length) break;
    const groups = new Map();
    for (const entry of data) {
      if (!groups.has(entry.bucket)) groups.set(entry.bucket, []);
      groups.get(entry.bucket).push(entry.object_path);
    }
    for (const [bucket, paths] of groups) {
      const { error: removalError } = await sb.storage.from(bucket).remove(paths);
      if (removalError) throw new Error("Storage removal failed; the queue was preserved for retry.");
      const { error: queueError } = await sb.from("report_photo_removals").delete().eq("bucket", bucket).in("object_path", paths);
      if (queueError) throw new Error("Could not acknowledge Storage removal; retry the queue.");
      removed += paths.length;
    }
  }
  console.log(`Photo cleanup acknowledged ${removed} object(s).`);
}

try {
  await cleanup();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Photo cleanup failed.");
  process.exitCode = 1;
}
