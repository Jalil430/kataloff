import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { compute, getInstallmentLimits } from "../src/lib/api.js";

const read = path => readFileSync(new URL("../dist/" + path, import.meta.url), "utf8");
const urls = ["https://kataloff-if.ru/", "https://kataloff-if.ru/calculator/"];

test("only public pages are listed, crawlable and readable before hydration", () => {
  const robots = read("robots.txt");
  assert.match(robots, /User-agent: OAI-SearchBot\s+Allow: \/\s/);
  assert.match(robots, /Sitemap: https:\/\/kataloff-if\.ru\/sitemap\.xml/);
  assert.deepEqual([...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), urls);
  const titles = new Set();
  for (const url of urls) {
    const html = read(new URL(url).pathname.slice(1) + "index.html");
    assert.ok(html.includes('<html lang="ru">'));
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'));
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.doesNotMatch(html, /noindex|#\/calculator|#\/check|[?&]data=/);
    const title = html.match(/<title>(.+?)<\/title>/)[1];
    assert.match(title, /Чечне.*Kataloff/);
    titles.add(title);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    assert.match(html, /href="\/calculator\/"/);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(graph["@graph"].find(item => item["@type"] === "WebPage").url, url);
  }
  assert.equal(titles.size, 2);
  assert.match(read("index.html"), /Исламская рассрочка/);
  assert.match(read("index.html"), /Грозного/);
});

test("account, error page and referenced assets", () => {
  for (const path of ["check/index.html", "404.html"]) {
    assert.match(read(path), /<meta name="robots" content="noindex/);
  }
  for (const path of ["index.html", "calculator/index.html", "check/index.html"]) {
    const html = read(path);
    assert.doesNotMatch(html, /(?:src|srcSet|href)="\/src\//i);
    for (const [, file] of html.matchAll(/(?:src|srcset|href)="\/([^"?]+\.(?:png|css|js|svg))/gi)) {
      assert.ok(existsSync(new URL("../dist/" + file, import.meta.url)), file);
    }
  }
});

test("the calculator starts with an editable month field and a slider before touch enhancement", () => {
  const html = read("calculator/index.html");
  assert.match(html, /<label for="term">Срок рассрочки<\/label>/);
  assert.match(html, /id="term"[^>]+type="text"[^>]+inputMode="numeric"[^>]+value="3"/i);
  assert.doesNotMatch(html, /class="term-reel"|role="spinbutton"/);
  assert.match(html, /type="range"[^>]+aria-label="Срок рассрочки в месяцах"[^>]+value="3"/);
  assert.match(html, /<output[^>]+for="price term"/);
  assert.match(read("index.html"), /href="\/calculator\/#price=50000&amp;term=6"/);
  assert.equal(read("CNAME").trim(), "kataloff-if.ru");
});

test("default quote and all three existing limits survive prerendering", () => {
  const html = read("calculator/index.html").replaceAll("\u00a0", " ").replace(/<[^>]*>/g, "");
  const quote = compute({ price: 50000, term: 3, hasGuarantor: true, hasDown: false });
  assert.equal(quote.monthlyPayment, 19900);
  assert.equal(quote.total, 59700);
  for (const [guarantor, down, max] of [[false, true, 70000], [true, false, 100000], [true, true, 200000]]) {
    assert.equal(getInstallmentLimits(guarantor, down).maxPrice, max);
    assert.ok(html.includes(max.toLocaleString("ru-RU").replaceAll("\u00a0", " ")));
  }
  assert.match(html, /19 900 ₽/);
  assert.match(html, /Итоговая стоимость\s*59 700 ₽/);
});

test("the public quote keeps monthly markup and drops the repeated explanations", () => {
  const calculator = read("calculator/index.html").replace(/<[^>]*>/g, "");
  assert.match(calculator, /Наценка за месяц/);
  assert.doesNotMatch(calculator, /Наценка за\s*\d+\s*мес\.|Первый взнос составляет от/);
  const home = read("index.html");
  assert.doesNotMatch(home, /Как узнать наценку до подачи заявки/);
  for (const html of [home, calculator]) {
    assert.match(html, /Итоговая стоимость/);
    assert.doesNotMatch(html, /Итого с наценкой/);
  }
});

test("legacy navigation keeps personal data in the fragment", () => {
  const run = (hash, pathname = "/") => {
    let destination;
    runInNewContext(read("legacy-links.js"), {
      location: { pathname, hash, search: "", replace: url => { destination = url; } },
      addEventListener() {},
    });
    return destination;
  };
  assert.equal(run("#/calculator"), "/calculator/");
  assert.equal(run("#/"), "/");
  assert.equal(run("#/check?data=v1.example"), "/check/#/check?data=v1.example");
  assert.equal(run("#/check?data=v1.example", "/check/"), undefined);
  assert.equal(run("", "/check/"), undefined);
  assert.equal(run("#//example.com"), undefined);
  assert.equal(run(""), undefined);
});

test("home page shows its six-month example, limits and personal link", () => {
  const page = read("index.html").replaceAll("\u00a0", " ").replace(/<[^>]*>/g, "");
  const quote = compute({ price: 50000, term: 6, hasGuarantor: true, hasDown: false });
  for (const n of [quote.monthlyPayment, quote.total, 70000, 100000, 200000]) {
    assert.ok(page.includes(n.toLocaleString("ru-RU").replaceAll("\u00a0", " ") + " ₽"));
  }
  assert.match(page, /личную ссылку от Kataloff/);
  assert.match(page, /WhatsApp/);
  assert.match(page, /укажите ФИО и номер рассрочки\./);
  for (const path of ["index.html", "calculator/index.html"]) {
    assert.match(read(path), /Напишите в WhatsApp/);
    assert.doesNotMatch(read(path), /Работаем только онлайн|Не пересылайте личную ссылку/);
  }
  assert.doesNotMatch(page, /одобрение в кратчайшие сроки/);
});
