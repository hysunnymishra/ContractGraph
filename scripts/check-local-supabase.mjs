import { writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { localStatus, root } from "./local-supabase.mjs";

try {
  const { cli } = localStatus();
  const command = process.argv[2];
  if (command === "pgtap") {
    const output = cli(["test", "db"]);
    if (!output.includes("All tests successful")) throw new Error();
    console.log(output.split("\n").filter(line => /All tests successful|Files=|Result:/.test(line)).join("\n"));
  } else if (command === "types") {
    const output = cli(["gen", "types", "--lang", "typescript", "--schema", "public"]);
    if (!output.includes("export type Database")) throw new Error();
    const target = join(root, "src/types/database.types.ts");
    writeFileSync(target + ".tmp", output.replace(/[\t ]+$/gm, "").trimEnd() + "\n");
    renameSync(target + ".tmp", target);
    console.log("Generated public database types from the local schema.");
  } else throw new Error();
} catch {
  console.error("Local Supabase check failed. Confirm the isolated stack is running and the command is supported.");
  process.exitCode = 1;
}
