// Vite/Vitest cannot import files whose names contain "#" (SAP namespace /ui2/).
// Remove those unused open-abap-core imports from the generated init.mjs.
import { readFileSync, writeFileSync } from "node:fs";
const f = "build/abap-js/init.mjs";
const lines = readFileSync(f, "utf8").split("\n");
const kept = lines.filter((l) => !l.includes("%23"));
writeFileSync(f, kept.join("\n"));
console.log(`postprocess: removed ${lines.length - kept.length} namespaced import(s)`);
