import test from "node:test";
import assert from "node:assert/strict";
import Blueprint from "../src/scripts/classes/blueprint.js";
import F from "../src/scripts/frankenstein.js";
import Storage from "../src/scripts/storage.js";
import originalCatalog from "../src/data/srd-5.1-en.json" with { type: "json" };
import { labels, normalize } from "../src/scripts/localization.js";

const srd = originalCatalog.vault;
F.initialise(Storage.getChallenges(), Storage.getRoles(), Storage.getRanks());

test("Legacy files retain level zero, traits and notes", () => {
	const b = new Blueprint({ name: "Ворон", level: 0, type: "Elite", role: "Scout",
		traits: [{ name: "Полёт", description: "Быстрый" }], notes: "Запись" });
	assert.equal(b.description.level, 0);
	assert.equal(b.description.rank, "elite");
	assert.equal(b.traits[0].detail, "Быстрый");
	assert.equal(b.notes[0].detail, "Запись");
});

test("Legacy creature type, size and alignment survive separately from rank", () => {
	const b = new Blueprint({ type: "Дракон", rank: "Elite", size: "Большой", alignment: "chaotic evil" });
	assert.equal(b.getType(), "dragon");
	assert.equal(b.getRank(), "elite");
	assert.equal(b.getSize(), "large");
	assert.equal(b.getAlignment(), "chaotic evil");
});

test("Russian labels and old IDs survive JSON round trips", () => {
	for (const [group, options] of Object.entries(labels)) {
		for (const [id, label] of Object.entries(options)) {
			assert.equal(normalize(group, id), id);
			assert.equal(normalize(group, label), id);
		}
	}
	const b = new Blueprint();
	Object.assign(b.description, { size: "Большой", type: "Дракон", alignment: "Хаотично Злое" });
	b.setSkills([{ name: "Восприятие", proficiency: "proficient" }]);
	b.languages = [{ name: "Общий" }, { name: "custom", custom: "Лесной" }];
	b.resistances = [{ type: "Огонь" }];
	b.conditions = [{ type: "unconcious" }];
	const saved = new Blueprint(JSON.parse(JSON.stringify(b)));
	const m = F.createMonster(saved);
	assert.equal(m.getSize(), "large");
	assert.equal(m.getType(), "dragon");
	assert.equal(m.getAlignment(), "chaotic evil");
	assert.equal(m.getSenses().at(-1).value, 12);
	assert.deepEqual(m.languages, ["common", "Лесной"]);
	assert.deepEqual(m.resistances, ["fire"]);
	assert.deepEqual(m.conditions, ["unconscious"]);
});

test("SRD entries load without losing skills or languages", () => {
	for (const { blueprint } of srd) {
		const b = new Blueprint(blueprint);
		const m = F.createMonster(b);
		assert.equal(m.getName(), blueprint.description.name);
		assert.equal(F.createVaultMonster(b).getHpAverage(), m.getHpAverage());
	}
	const aboleth = F.createMonster(new Blueprint(srd[0].blueprint));
	assert.equal(aboleth.getSenses().at(-1).value, 20);
	assert.deepEqual(aboleth.languages, ["deep speech", "telepathy 120 ft."]);
});

test("Solo HP never leaks between different party sizes, phases or vault rows", () => {
	const solo = players => {
		const b = new Blueprint();
		Object.assign(b.description, { rank: "solo", players });
		return b;
	};
	const a = solo(3), b = solo(6);
	assert.equal(F.createMonster(a).getHpAverage(), 98);
	assert.equal(F.createMonster(b).getHpAverage(), 195);
	assert.equal(F.createVaultMonster(a).getHpAverage(), 98);
	b.description.phases = 3;
	assert.equal(F.createVaultMonster(b).getHpAverage(), 65);
	assert.equal(Storage.getRanks().solo.hp, 4);
});

test("All 952 standard combinations have finite stats and consistent vault rows", () => {
	for (let level = -3; level <= 30; level++) {
		for (const role of Object.keys(Storage.getRoles())) {
			for (const rank of Object.keys(Storage.getRanks())) {
				const b = new Blueprint();
				Object.assign(b.description, { level, role, rank });
				const m = F.createMonster(b), v = F.createVaultMonster(b);
				for (const value of [m.getAcValue(), m.getHpAverage(), m.getAttackDamage(), m.getChallengeXp()]) {
					assert.ok(Number.isFinite(value));
				}
				assert.deepEqual([v.ac, v.hp, v.challenge], [m.ac, m.hp, m.challenge]);
			}
		}
	}
});
