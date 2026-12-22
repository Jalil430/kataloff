import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";

const origin = "https://kataloff-if.ru";
const pages = [
  {
    path: "/",
    title: "Исламская рассрочка в Чечне и Грозном — Kataloff",
    description: "Рассчитайте стоимость покупки в рассрочку в Чечне. Узнайте наценку и платёж до заявки, а после покупки проверяйте остаток и график платежей с телефона.",
  },
  {
    path: "/calculator/",
    title: "Калькулятор исламской рассрочки в Чечне — Kataloff",
    description: "Рассчитайте ежемесячный платёж и итоговую стоимость товара в Kataloff. Выберите срок, первый взнос и наличие поручителя. Расчёт предварительный.",
  },
];
const organization = {
  "@type": "Organization", "@id": origin + "/#organization",
  name: "Kataloff", url: origin + "/", logo: origin + "/Logo%20Icon.png",
  telephone: "+79380000599", email: "kataloff.if@yandex.com",
  areaServed: { "@type": "AdministrativeArea", name: "Чеченская Республика" },
};

function metadata({ path, title, description }) {
  const url = origin + path;
  const graph = [
    organization,
    { "@type": "WebSite", "@id": origin + "/#website", name: "Kataloff",
      url: origin + "/", inLanguage: "ru", publisher: { "@id": organization["@id"] } },
    { "@type": "WebPage", name: title, description, url, inLanguage: "ru",
      isPartOf: { "@id": origin + "/#website" } },
  ];
  return `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="ru_RU">
    <meta property="og:site_name" content="Kataloff">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${origin}/Logo%20Icon.png">
    <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>`;
}

const template = await readFile("dist/index.html", "utf8");
const root = '<div id="root"></div>';
const title = "<title>Kataloff</title>";
if (!template.includes(root) || !template.includes(title)) throw Error("Missing HTML template markers");

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: "custom",
});
try {
  const { render } = await vite.ssrLoadModule("/src/render.jsx");
  for (const page of pages) {
    await mkdir("dist" + page.path, { recursive: true });
    const body = render(page.path);
    const html = template.replace(title, () => metadata(page))
      .replace(root, () => `<div id="root">${body}</div>`);
    await writeFile("dist" + page.path + "index.html", html);
  }
} finally {
  await vite.close();
}

const urls = pages.map(({ path }) => `  <url><loc>${origin}${path}</loc></url>`).join("\n");
await writeFile("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`);

// The private entry point must have no public page content, schema or canonical URL.
await mkdir("dist/check", { recursive: true });
await writeFile("dist/check/index.html", template.replace(title,
  '<title>Мои рассрочки — Kataloff</title><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer">'));
