import { localContext } from "./local-supabase.mjs";
localContext().cli(["stop"]);
console.log("Local Supabase stopped. Sandbox files retained.");
