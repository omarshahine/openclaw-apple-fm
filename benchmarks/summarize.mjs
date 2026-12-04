import { readFileSync } from "node:fs";
const rows = process.argv.slice(2).flatMap((file) => JSON.parse(readFileSync(file, "utf8")));
const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
console.log("| Sample | Backend | Median wall time | Recall | Precision | Tokens | Tiles |\n|---|---|---:|---:|---:|---:|---:|");
for (const sample of [...new Set(rows.map((r) => r.sample))].sort()) {
  for (const backend of ["vision", "fm"]) {
    const group = rows.filter((r) => r.sample === sample && r.backend === backend);
    if (!group.length) continue;
    const mean = (key) => group.reduce((sum, r) => sum + r[key], 0) / group.length;
    console.log(`| ${sample} | ${backend} | ${(median(group.map((r) => r.milliseconds)) / 1000).toFixed(3)} s | ${(mean("recall") * 100).toFixed(1)}% | ${(mean("precision") * 100).toFixed(1)}% | ${mean("tokens").toFixed(0)} | ${group[0].tiles} |`);
  }
}
