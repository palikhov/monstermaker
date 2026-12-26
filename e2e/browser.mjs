import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import http from "node:http";
import { pathToFileURL } from "node:url";
import fs from "node:fs/promises";
import Blueprint from "../src/scripts/classes/blueprint.js";

const server = http.createServer(async (req, res) => {
	const file = req.url === "/" ? "/index.html" : req.url;
	if (!/^\/(index.html|(?:data|images|scripts|stylesheets)\/[\w.-]+)$/.test(file)) {
		return res.writeHead(404).end();
	}
	try {
		const bytes = await fs.readFile("dist" + file);
		const types = { json: "application/json", js: "text/javascript", css: "text/css", html: "text/html; charset=utf-8", jpg: "image/jpeg", png: "image/png" };
		res.setHeader("Content-Type", types[file.split(".").pop()] || "application/octet-stream");
		res.end(bytes);
	} catch {
		res.writeHead(404).end();
	}
});
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port;
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
page.setDefaultTimeout(9000);
const errors = [], catalogRequests = [];
page.on("request", request => {
	if (request.url().includes("/data/srd-")) catalogRequests.push(request.url());
});
page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
await page.route(/googletagmanager|google-analytics/, route => route.fulfill({ contentType: "text/javascript", body: "" }));
const preview = page.locator(".monster-preview");
const field = key => page.locator('[name="description.' + key + '"]');
const upload = (id, data) => page.setInputFiles("#" + id + "-import-file", {
	name: "test.json", mimeType: "application/json", buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data))
});
async function waitForModal(id) {
	await page.waitForFunction(id => {
		const dialog = window.jQuery("#" + id);
		return dialog.hasClass("show") && !dialog.data("bs.modal")._isTransitioning;
	}, id);
}
async function openPicker() {
	await page.click(".vault > .card-footer .dropdown-toggle");
	await page.click(".btn-import-srd");
	await waitForModal("modal-import-srd-monsters");
}
async function dismiss(id) {
	await waitForModal(id);
	await page.click("#" + id + ".show .close");
	await page.waitForSelector("#" + id, { state: "hidden" });
	await page.waitForSelector(".modal-backdrop", { state: "detached" });
	await page.waitForSelector("body:not(.modal-open)");
}
async function rename(name) {
	if (!await field("name").isVisible()) await page.click('[data-target="#blueprint-description"]');
	await field("name").fill(name);
	await field("name").blur();
}
async function download(selector) {
	await page.click(".panel > .card-footer .dropdown-toggle");
	const [file] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
	return JSON.parse(await fs.readFile(await file.path(), "utf8"));
}

try {
	await page.goto(url, { waitUntil: "domcontentloaded" });
	assert.equal(await field("size").inputValue(), "medium");
	const old = new Blueprint();
	Object.assign(old.description, { name: 'Змей "Огонь"', size: "Большой", type: "Дракон", alignment: "Хаотично Злое" });
	old.skills = [{ name: "Восприятие", proficiency: "proficient" }];
	old.languages = [{ name: "Общий" }, { name: "custom", custom: "Речь птиц" }];
	old.resistances = [{ type: "Огонь" }];
	old.conditions = [{ type: "Испуганное" }];
	old.bonus_actions = [{ name: "Рывок", detail: "Вперёд" }];
	old.actions = [{ name: "Атака", detail: "_Удар_ [damage, d4] <em>текст</em>" }];
	await upload("laboratory", { blueprint: old });
	await page.waitForSelector(".monster-skills");
	assert.equal(await field("name").inputValue(), old.description.name);
	assert.match(await preview.innerText(), /пассивное Восприятие 12/);
	assert.match(await preview.innerText(), /Удар 3 .*<em>текст<\/em>/);
	await rename("Дракон");
	for (const invalid of ["{", { blueprint: { vid: 1, description: { name: "Черновик" } } }]) {
		await upload("laboratory", invalid);
		await dismiss("modal-import-blueprint-failure");
		assert.equal(await field("name").inputValue(), "Дракон");
	}
	const foundry = await download(".btn-export-to-foundry");
	assert.equal(foundry.type, "npc");
	assert.equal(foundry.system.traits.size, "lg");
	assert.equal(foundry.items.length, 2);
	await page.click(".laboratory .btn-save");
	await dismiss("modal-new-monster");
	await rename("Новый дракон");
	await page.click(".vault.edit .btn-save");
	await dismiss("modal-updated");
	await page.reload({ waitUntil: "domcontentloaded" });
	assert.equal(await field("type").inputValue(), "dragon");
	assert.equal(await field("size").inputValue(), "large");
	assert.equal(await field("alignment").inputValue(), "chaotic evil");
	const text = await preview.innerText();
	for (const value of ["Новый дракон", "Восприятие +2", "Огонь", "Испуганное", "Общий", "Речь птиц", "Рывок"]) {
		assert.ok(text.includes(value), value + " missing: " + text);
	}
	const saved = await download(".btn-export-to-json");
	assert.equal(saved.monster.blueprint.actions[0].detail, old.actions[0].detail);
	assert.equal((await download(".btn-export-to-foundry")).name, "Новый дракон");
	await page.click(".monster-preview .btn-show-gmbinder");
	await page.waitForSelector("#modal-gmbinder.show");
	assert.match(await page.locator("#modal-gmbinder .modal-body").innerText(), /<em>текст<\/em>/);
	await dismiss("modal-gmbinder");
	const [png] = await Promise.all([page.waitForEvent("download"), page.click(".btn-png")]);
	assert.ok((await fs.stat(await png.path())).size > 1000);
	console.log("Russian v1, invalid files, rename, reload, Foundry, JSON, GMBinder and PNG passed");

	await page.goto(url + "/#/vault");
	await page.waitForSelector("#table-monsters .table-card");
	await upload("vault", { vault: [saved.monster, { blueprint: {} }] });
	await dismiss("modal-import-monsters-failure");
	assert.equal(await page.locator(".table-card").count(), 1);
	await openPicker();
	assert.deepEqual(catalogRequests, []);
	await page.selectOption("#catalog-source", "srd-5.1-en");
	await page.click("#modal-import-srd-monsters .btn-confirm");
	await page.waitForSelector("#modal-imported-monsters.show");
	assert.equal(await page.locator("#modal-imported-monsters .count").innerText(), "322");
	await dismiss("modal-imported-monsters");
	const library = await download(".btn-export-to-json");
	assert.equal(library.vault.length, 323);
	assert.equal(catalogRequests.length, 1);
	assert.ok(catalogRequests[0].endsWith("/data/srd-5.1-en.json"));
	const confirm = page.locator("#modal-import-srd-monsters .btn-confirm");
	const listed = page.locator(".catalog-list label:visible");
	await openPicker();
	await page.route("**/data/srd-5.1-ru.json", route => route.fulfill({ status: 503 }), { times: 1 });
	await page.selectOption("#catalog-source", "srd-5.1-ru");
	await page.waitForSelector(".catalog-retry");
	assert.ok(await confirm.isDisabled());
	await page.click(".catalog-retry");
	await page.fill("#catalog-search", "аболет");
	assert.equal(await listed.count(), 1);
	await page.click("#catalog-all");
	assert.ok(await confirm.isDisabled());
	await page.click("#catalog-all");
	await confirm.click();
	await dismiss("modal-imported-monsters");
	await openPicker();
	await page.selectOption("#catalog-source", "srd-5.2-en");
	await page.fill("#catalog-search", "aboleth");
	await page.check("#catalog-skip");
	assert.ok(await confirm.isDisabled());
	await page.selectOption("#catalog-source", "srd-5.2-ru");
	await page.fill("#catalog-search", "Аболет");
	await confirm.click();
	await dismiss("modal-imported-monsters");
	await openPicker();
	// A delayed response must not replace a newer choice or enable the wrong batch.
	let release;
	const delayed = new Promise(resolve => { release = resolve; });
	await page.route("**/data/srd-5.1-en.json", async route => {
		await delayed;
		await route.continue();
	}, { times: 1 });
	const request = page.waitForRequest("**/data/srd-5.1-en.json");
	await page.selectOption("#catalog-source", "srd-5.1-en");
	await request;
	await page.selectOption("#catalog-source", "custom");
	const response = page.waitForResponse("**/data/srd-5.1-en.json");
	release();
	await (await response).finished();
	assert.ok(await confirm.isDisabled());
	assert.ok(await page.locator("#catalog-file").isVisible());
	const setCatalog = value => page.setInputFiles("#catalog-file", {
		name: "bestiary.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(value))
	});
	await setCatalog([old, {}]);
	await page.waitForSelector(".catalog-status.text-danger");
	assert.ok(await confirm.isDisabled());
	await setCatalog([old, { name: "Ворон <b>1</b>", type: "Minion", level: 0, role: "Scout" }]);
	await page.fill("#catalog-search", "ворон");
	assert.equal(await listed.innerText(), "Ворон <b>1</b>");
	await confirm.click();
	await dismiss("modal-imported-monsters");
	const batch = (await download(".btn-export-to-json")).vault;
	assert.equal(batch.length, 326);
	const translated = batch.at(-2).blueprint;
	assert.match(translated.actions[1].detail, /12 \(2к6 \+ 5\) дробящего урона/);
	assert.match(translated.legendaryActions[1].detail, /восстанавливает/);
	assert.deepEqual(batch[0], library.vault[0]);
	assert.deepEqual(batch.slice(-3).map(row => row.blueprint.description.name), ["Аболет", "Аболет", "Ворон <b>1</b>"]);
	assert.deepEqual(batch.slice(-3,-1).map(row => row.blueprint.hp.average), [135, 150]);
	console.log("Lazy catalogs, retry, filters, both editions and custom JSON passed");
	assert.ok(library.vault.every(row => !row.monster));
	await page.goto(url + "/#/vault/2");
	await page.waitForSelector(".vault.edit");
	await rename("Аболет");
	assert.match(await preview.innerText(), /пассивное Восприятие 20/);
	assert.match(await preview.innerText(), /Глубинная речь/);
	console.log("Vault batch validation, SRD and Aboleth passed");

	await page.evaluate(() => {
		localStorage.setItem("laboratory", "{");
		localStorage.setItem("settings", "null");
	});
	await page.goto(url + "/#/laboratory");
	await page.reload({ waitUntil: "domcontentloaded" });
	await page.waitForSelector("#storage-notice button");
	assert.equal(await field("name").inputValue(), "Дракон");
	await rename("Восстановлено");
	assert.equal(await page.evaluate(() => localStorage.getItem("laboratory.damaged")), "{");
	await upload("laboratory", { blueprint: { name: "Ворон", type: "Minion", level: 0, role: "Scout", notes: "Метка" } });
	await page.waitForSelector(".monster-notes");
	assert.equal(await field("level").inputValue(), "0");
	assert.equal(await field("rank").inputValue(), "minion");
	assert.match(await preview.innerText(), /Метка/);
	await page.evaluate(() => {
		const store = Storage.prototype.setItem;
		Storage.prototype.setItem = function(key, value) {
			if (key === "laboratory" || key === "monsters") throw new DOMException("Quota", "QuotaExceededError");
			return store.call(this, key, value);
		};
	});
	await rename("Не потерять");
	await page.click(".laboratory .btn-save");
	assert.equal((await download(".btn-export-to-json")).blueprint.description.name, "Не потерять");
	assert.match(await page.locator("#storage-notice").innerText(), /не сохранены/);
	await page.goto(pathToFileURL("dist/index.html").href + "#/vault", { waitUntil: "domcontentloaded" });
	await openPicker();
	await page.selectOption("#catalog-source", "srd-5.2-en");
	await page.fill("#catalog-search", "giant frog");
	assert.equal(await listed.count(), 1);
	assert.ok(catalogRequests.at(-1).endsWith("/data/srd-5.2-en.json.js"));
	await confirm.click();
	await dismiss("modal-imported-monsters");
	assert.equal((await download(".btn-export-to-json")).vault[0].blueprint.hp.average, 18);
	await page.click("#table-monsters .table-card");
	await page.waitForSelector(".vault.edit");
	await rename("Лягушка");
	await page.click(".vault.edit .btn-save");
	await dismiss("modal-updated");
	await page.reload({ waitUntil: "domcontentloaded" });
	assert.match(await preview.innerText(), /Скрытность \+4/);
	const frog = (await download(".btn-export-to-json")).monster.blueprint;
	assert.equal(frog.skills.find(s => s.name === "stealth").adjustment, 1);
	console.log("Local file catalog import passed");
	assert.deepEqual(errors, []);
	console.log("Recovery, v0 imports and quota handling passed");
} finally {
	await browser.close();
	server.close();
}
