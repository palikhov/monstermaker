import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogs, catalogEntries, loadCatalog } from "../src/scripts/catalogs.js";
import { readBlueprint } from "../src/scripts/imports.js";
import { foundryActor } from "../src/scripts/foundry.js";
import F from "../src/scripts/frankenstein.js";
import Storage from "../src/scripts/storage.js";

F.initialise(Storage.getChallenges(), Storage.getRoles(), Storage.getRanks());
const data = id => JSON.parse(readFileSync(new URL("../src/data/" + id + ".json", import.meta.url), "utf8"));

for (const { id } of catalogs) {
	test(id + " imports, renders and round-trips every creature", () => {
		const entries = catalogEntries(data(id));
		assert.equal(entries.length, id.startsWith("srd-5.1") ? 322 : 329);
		assert.equal(new Set(entries.map(x => x.name)).size, entries.length);
		for (const { record, name } of entries) {
			const b = readBlueprint(record.blueprint);
			const m = F.createMonster(b);
			assert.equal(m.getName(), name);
			assert.equal(m.getHpAverage(), record.blueprint.hp.average, name);
			assert.equal(m.getAcValue(), record.blueprint.ac.base, name);
			assert.deepEqual(readBlueprint(JSON.parse(JSON.stringify(b))), b, name);
		}
	});
}

test("Localized catalogs preserve ability scores, challenge, saves and skills", () => {
	for (const edition of ["5.1", "5.2"]) {
		const original = data("srd-" + edition + "-en").vault;
		const localized = data("srd-" + edition + "-ru").vault;
		for (const [i, { blueprint }] of original.entries()) {
			const other = localized[i].blueprint;
			assert.match(other.description.name, /[а-яё]/i);
			for (const field of ["abilities", "challenge", "savingThrows", "skills", "hp"]) {
				assert.deepEqual(other[field], blueprint[field], blueprint.description.name);
			}
			if (blueprint.actions.length) assert.ok(other.actions.length || other.reactions.length, blueprint.description.name);
		}
	}
	const aboleth = data("srd-5.2-ru").vault[0].blueprint;
	assert.equal(aboleth.description.name, "Аболет");
	assert.equal(aboleth.hp.average, 150);
	assert.equal(aboleth.actions[1].name, "Щупальце");
	assert.match(aboleth.actions[1].detail, /15 фт\./);
});

test("Russian SRD 5.2 translates every ability and preserves numbers, dice and DCs", () => {
	const original = data("srd-5.2-en").vault;
	const localized = data("srd-5.2-ru").vault;
	const numbers = text => text.replaceAll("к", "d").match(/\d+d\d+(?:\s*[+−-]\s*\d+)?|\d+/g) || [];
	const fields = ["traits", "actions", "bonus_actions", "reactions", "legendaryActions", "lairActions", "notes"];
	for (const [i, { blueprint: source }] of original.entries()) {
		const target = localized[i].blueprint;
		const name = source.description.name;
		assert.ok(fields.some(field => field !== "notes" && target[field].length), name);
		for (const field of fields) {
			const entries = target[field];
			assert.ok(entries.length >= source[field].length, name + " " + field);
			for (const [j, entry] of entries.entries()) {
				const label = name + " " + field + " " + j;
				assert.match(entry.detail, /[а-яё]/i, label);
				assert.doesNotMatch((entry.name || "") + entry.detail, /[a-z#~@]/i, label);
				const english = source[field][j];
				if (!english) continue; // Additional reactions and coven magic from the SRD.
				assert.deepEqual(numbers(entry.detail), numbers(english.detail), label);
				assert.deepEqual([...entry.detail.matchAll(/КС (?:высвобождения |спасброска )?(\d+)/g)].map(m => m[1]),
					[...english.detail.matchAll(/DC (\d+)/g)].map(m => m[1]), label);
			}
		}
	}
	const find = name => localized[original.findIndex(r => r.blueprint.description.name === name)].blueprint;
	assert.match(find("Shrieker Fungus").reactions[0].detail, /300 фт\./);
	assert.match(find("Night Hag").traits.find(t => t.name === "Магия ковена").detail, /КС спасброска 14/);
	assert.match(find("Vrock").actions.find(t => t.name.includes("визг")).detail, /Демоны автоматически/);
	assert.match(find("Unicorn").legendaryActions.find(t => t.name.includes("рог")).detail, /не провоцируя/);
});

test("Picker validates complete custom catalogs and rejects unknown sources", async () => {
	const legacy = { name: "Ворон", level: 0, role: "Scout", type: "Minion" };
	for (const contents of [[legacy], { vault: [legacy] }, { monster: { blueprint: legacy } }, legacy]) {
		assert.equal(catalogEntries(contents)[0].name, "Ворон");
	}
	for (const bad of [[], [legacy, {}], { vault: [] }, { vault: [null] }]) {
		assert.throws(() => catalogEntries(bad));
	}
	await assert.rejects(loadCatalog("../images"), /Неизвестный/);
});

test("SRD bonuses survive the native format and Foundry export", () => {
	const rows = data("srd-5.2-en").vault;
	const rendered = name => {
		const b = readBlueprint(rows.find(r => r.blueprint.description.name === name).blueprint);
		const m = F.createMonster(b);
		return { m, actor: foundryActor(m, b) };
	};
	for (const [name, rating, proficiency] of [["Barbed Devil", 5, 3], ["Bone Devil", 9, 4]]) {
		const { m } = rendered(name);
		assert.equal(Number(m.getChallengeRating()), rating);
		assert.equal(m.getChallengeProficiency(), proficiency);
	}
	for (const [name, bonus] of [["Giant Frog", 4], ["Shambling Mound", 3]]) {
		const { m, actor } = rendered(name);
		assert.equal(m.skills.find(skill => skill.name === "stealth").modifier, bonus);
		assert.equal(actor.system.skills.ste.roll.bonus, "1");
	}
	const dragon = rendered("Young White Dragon");
	assert.equal(dragon.m.savingThrows.find(save => save.ability === "int").modifier, 2);
	assert.equal(dragon.actor.system.abilities.int.save.roll.bonus, "1");
});
