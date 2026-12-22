import { access, cp, readdir, rm, writeFile } from "node:fs/promises";
const publicOnly = process.argv.includes("--public-only");
if (!publicOnly) await import("./require-lookup.mjs");

for (const file of ["index.html", "calculator/index.html", "check/index.html", "CNAME", "robots.txt", "sitemap.xml"]) {
  await access("dist/" + file);
}
// Copy before cleanup. Leave domain verification files and hand-managed assets intact.
await cp("dist", "../docs", {
  recursive: true,
  filter: src => !publicOnly || !/^dist[\\/](check|assets)(?:[\\/]|$)/.test(src),
});
await writeFile("../docs/.nojekyll", "");
const current = new Set(await readdir("dist/static"));
for (const dir of publicOnly ? ["static"] : ["assets", "static"]) {
  const files = await readdir("../docs/" + dir).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  for (const file of files) {
    if (/^(?:index|Account)-[\w-]{8}\.(?:js|css)$/.test(file) && !current.has(file)) {
      await rm("../docs/" + dir + "/" + file);
    }
  }
}
