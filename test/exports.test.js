import test from "node:test";
import assert from "node:assert/strict";
import Blueprint from "../src/scripts/classes/blueprint.js";
import F from "../src/scripts/frankenstein.js";
import Storage from "../src/scripts/storage.js";
import Exporters from "../src/scripts/exporters.js";
import originalCatalog from "../src/data/srd-5.1-en.json" with { type: "json" };
const srd = originalCatalog.vault;

F.initialise(Storage.getChallenges(), Storage.getRoles(), Storage.getRanks());

test("Foundry NPC JSON contains derived stats, fractional CR, features and custom values", () => {
	const b = Storage.getDefaultLaboratory().blueprint;
	b.setName("Дракон");
	b.bonus_actions = [{ name: "Шаг", detail: "_Прыжок_" }];
	b.resistances = [{ type: "Огонь" }, { type: "custom", custom: "Сон" }];
	const actor = Exporters.blueprintToFoundry(new Blueprint(b));
	assert.equal(actor.name, "Дракон");
	assert.equal(actor.type, "npc");
	assert.equal(actor.system.details.cr, 0.25);
	assert.equal(actor.system.attributes.hp.max, 33);
	assert.equal(actor.system.attributes.ac.flat, 10);
	assert.deepEqual(actor.system.attributes.ac.calcs, ["natural"]);
	assert.equal(actor.system.attributes.movement.speeds.walk, "30");
	assert.equal(actor.system.traits.size, "med");
	assert.deepEqual(actor.system.traits.dr, { value: ["fire"], custom: "Сон" });
	const jump = actor.items.find(item => item.name === "Шаг");
	assert.equal(jump.system.description.value, "<i>Прыжок</i>");
	assert.equal(Object.values(jump.system.activities)[0].activation.type, "bonus");
	assert.equal(Exporters.blueprintToImprovedInitiative(b).Name, "Дракон");
});

test("SRD NPCs export with manual abilities, saves, languages, expertise and senses", () => {
	const actor = Exporters.blueprintToFoundry(new Blueprint(srd[0].blueprint));
	assert.equal(actor.system.abilities.str.value, 21);
	assert.equal(actor.system.abilities.con.proficient, 1);
	assert.equal(actor.system.skills.prc.value, 2);
	assert.equal(actor.system.attributes.senses.ranges.darkvision, 120);
	assert.deepEqual(actor.system.traits.languages, { value: ["deep"], custom: "telepathy 120 ft." });
});

test("User text stays literal while supported markup works", () => {
	const b = new Blueprint();
	b.actions = [{ name: "Атака", detail: "<em>текст</em> & **удар**" }];
	assert.equal(F.createMonster(b).getActions()[0].detail, "&lt;em&gt;текст&lt;/em&gt; &amp; <b>удар</b>");
});
