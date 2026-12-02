import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache, tag cache or queue: this app caches nothing between requests and keeps no data.
export default defineCloudflareConfig();
