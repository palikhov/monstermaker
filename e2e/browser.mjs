import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import Blueprint from "../src/scripts/classes/blueprint.js";

const server = http.createServer(async (req, res) => {
	const file = req.url === "/" ? "/index.html" : req.url;
	if (!/^\/(index.html|(?:images|scripts|stylesheets)\/[\w.-]+)$/.test(file)) {
		return res.writeHead(404).end();
	}
	try {
		const bytes = await fs.readFile("dist" + file);
		const types = { js: "text/javascript", css: "text/css", html: "text/html; charset=utf-8", jpg: "image/jpeg", png: "image/png" };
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
const errors = [];
page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
await page.route(/googletagmanager|google-analytics/, route => route.fulfill({ contentType: "text/javascript", body: "" }));
const preview = page.locator(".monster-preview");
const field = key => page.locator('[name="description.' + key + '"]');
const upload = (id, data) => page.setInputFiles("#" + id + "-import-file", {
	name: "test.json", mimeType: "application/json", buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data))
});
async function dismiss(id) {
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
	await page.click(".vault > .card-footer .dropdown-toggle");
	await page.click(".btn-import-srd");
	await page.click("#modal-import-srd-monsters .btn-confirm");
	await page.waitForSelector("#modal-imported-monsters.show");
	assert.equal(await page.locator("#modal-imported-monsters .count").innerText(), "322");
	await dismiss("modal-imported-monsters");
	const library = await download(".btn-export-to-json");
	assert.equal(library.vault.length, 323);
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
	assert.deepEqual(errors, []);
	console.log("Recovery, v0 imports and quota handling passed");
} finally {
	await browser.close();
	server.close();
}
