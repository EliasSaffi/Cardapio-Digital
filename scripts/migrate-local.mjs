import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const root = process.cwd();
if (!fs.existsSync("dist/server/wrangler.json"))
  throw new Error("Execute npm run build antes de criar o banco local.");
const stateDirectory = path.resolve(
  root,
  process.env.CARDAPIO_STATE_DIR || ".wrangler/state",
);
fs.mkdirSync(stateDirectory, { recursive: true });
const ledger = path.join(stateDirectory, "cardapio-migrations.json");
const applied = fs.existsSync(ledger)
  ? JSON.parse(fs.readFileSync(ledger, "utf8"))
  : [];
const files = fs
  .readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort();
for (const file of files) {
  if (applied.includes(file)) continue;
  execFileSync(
    process.execPath,
    [
      "--import",
      "./scripts/sites-env.mjs",
      "./node_modules/wrangler/bin/wrangler.js",
      "d1",
      "execute",
      "DB",
      "--local",
      "--config",
      "dist/server/wrangler.json",
      "--persist-to",
      stateDirectory,
      "--file",
      `drizzle/${file}`,
    ],
    { stdio: "inherit", env: process.env },
  );
  applied.push(file);
  fs.writeFileSync(ledger + ".tmp", JSON.stringify(applied, null, 2));
  fs.renameSync(ledger + ".tmp", ledger);
}
console.log(
  "Banco local atualizado. As migrações hospedadas são gerenciadas separadamente pelo Sites.",
);
