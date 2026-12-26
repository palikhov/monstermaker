import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import Storage from "../src/scripts/storage.js";
import { damagedData, observeNotices } from "../src/scripts/persistence.js";
import { readSingle, readCollection } from "../src/scripts/imports.js";
import Blueprint from "../src/scripts/classes/blueprint.js";
import originalCatalog from "../src/data/srd-5.1-en.json" with { type: "json" };
const srd = originalCatalog.vault;

let db, messages;
beforeEach(() => {
	db = new Map();
	globalThis.localStorage = {
		getItem: key => db.get(key) ?? null,
		setItem: (key, value) => db.set(key, value),
		removeItem: key => db.delete(key)
	};
	observeNotices(list => { messages = list; });
	Storage.clear();
	Storage.load();
});

test("Stored Russian v1 and legacy v0 records keep IDs and timestamps without automatic rewrites", () => {
	const b = new Blueprint();
	Object.assign(b.description, { name: "Лев", size: "Большой", type: "Животное" });
	delete b.bonus_actions;
	const raw = JSON.stringify([{ id: 12, created: 123, updated: 456, blueprint: b },
		{ id: 17, blueprint: { name: "Ворон", level: 0, role: "Scout", type: "Minion" } }]);
	db.set("monsters", raw);
	Storage.load();
	assert.equal(db.get("monsters"), raw);
	assert.equal(Storage.getMonster(12).blueprint.getType(), "beast");
	assert.equal(Storage.getMonster(17).blueprint.getLevel(), 0);
	assert.equal(Storage.saveMonster(b), 18);
	assert.equal(Storage.getMonster(12).created, 123);
	assert.equal(Storage.getMonster(12).updated, 456);
	assert.equal(db.get("monsters.backup"), raw);
});

test("All three file wrappers, raw records, and entire SRD import", () => {
	const blueprint = new Blueprint();
	for (const file of [{ blueprint }, { monster: { blueprint } }, { monster: blueprint }, blueprint]) {
		assert.equal(readSingle(file).getSize(), "medium");
		assert.ok(Storage.importMonsters(readCollection(file)));
	}
	assert.ok(Storage.importMonsters(readCollection({ vault: srd })));
	Storage.load();
	assert.equal(Storage.getMonsters().length, srd.length + 4);
	assert.equal(Storage.getMonster(5).blueprint.getName(), "Aboleth");
});

test("Invalid batches never partially import or change the next ID", () => {
	const b = new Blueprint();
	Storage.saveMonster(b);
	const before = db.get("monsters");
	for (const bad of [null, {}, { vid: 1, description: { name: "Черновик" } },
		{ ...b, skills: [{}] }, { ...b, actions: [{ detail: {} }] }, { ...b, actions: "bad" }, { ...b, abilities: { quickstart: [] } },
		{ ...b, description: { ...b.description, level: "bad" } }, { ...b, vid: 999 }]) {
		assert.throws(() => Storage.importMonsters([b, bad]));
		assert.equal(Storage.getMonsters().length, 1);
		assert.equal(db.get("monsters"), before);
	}
	assert.equal(Storage.saveMonster(b), 2);
});

test("Corrupt storage recovers independently, using backup or keeping valid records", () => {
	const blueprint = new Blueprint();
	db.set("monsters", JSON.stringify([{ id: 2, blueprint }, { id: 3, blueprint: {} }]));
	db.set("laboratory", "{");
	db.set("laboratory.backup", JSON.stringify({ blueprint: { name: "Черновик", level: 3 } }));
	db.set("settings", "null");
	Storage.load();
	assert.equal(Storage.getLaboratoryBlueprint().getName(), "Черновик");
	assert.equal(Storage.getSettings().theme.monster, "diamond");
	assert.deepEqual(Storage.getMonsters().map(row => row.id), [2]);
	assert.equal(damagedData().laboratory, "{");
	assert.ok(messages.length);
	assert.ok(Storage.setLaboratoryBlueprint(blueprint));
	assert.equal(db.get("laboratory.damaged"), "{");
	assert.ok(Storage.saveMonster(blueprint));
	assert.equal(JSON.parse(db.get("monsters.damaged")).length, 2);
});

test("Failed writes preserve the current draft, vault contents and IDs", () => {
	const b = new Blueprint();
	Storage.saveMonster(b);
	const old = Storage.getLaboratoryBlueprint();
	const stored = db.get("monsters");
	localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
	assert.equal(Storage.updateMonster(1, old), false);
	assert.equal(Storage.saveMonster(old), null);
	assert.equal(Storage.deleteMonster(1), false);
	assert.equal(Storage.setLaboratoryBlueprint(b), false);
	assert.equal(Storage.importMonster(b), false);
	assert.equal(Storage.getMonsters().length, 1);
	assert.equal(Storage.getLaboratoryBlueprint(), old);
	assert.equal(db.get("monsters"), stored);
	assert.ok(messages.some(message => message.includes("не сохранены")));
});

test("Reset leaves other applications' data untouched", () => {
	db.set("unrelated", "keep");
	Storage.saveMonster(new Blueprint());
	Storage.clear();
	assert.deepEqual([...db.keys()], ["unrelated"]);
});

test("Opening editor sections does not replace the last draft backup", () => {
	const b = new Blueprint();
	b.setName("Последний черновик");
	Storage.setLaboratoryBlueprint(b);
	Storage.setLaboratoryBlueprint(new Blueprint());
	Storage.setLaboratoryDisplay({ "blueprint-description": true });
	db.set("laboratory", "{");
	Storage.load();
	assert.equal(Storage.getLaboratoryBlueprint().getName(), "Последний черновик");
});

test("A corrupt row cannot roll back newer valid monsters or restore deleted rows", () => {
	const row = (id, name) => ({ id, blueprint: { name, level: 1 } });
	db.set("monsters.backup", JSON.stringify([row(1, "Старый"), row(2, "Ворон"), row(3, "Удалён")]));
	db.set("monsters", JSON.stringify([row(1, "Новый"), { id: 2, blueprint: {} }, row(4, "Лев")]));
	Storage.load();
	assert.deepEqual(Storage.getMonsters().map(x => x.blueprint.getName()), ["Новый", "Ворон", "Лев"]);
});
