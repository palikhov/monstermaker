import Blueprint from "./classes/blueprint.js";
import roles from "./consts/default_roles.js";
import ranks from "./consts/default_ranks.js";
import { labels } from "./localization.js";

export const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const abilities = ["str", "dex", "con", "int", "wis", "cha"];

function check(valid) {
	if (!valid) throw new TypeError("Некорректные данные существа");
}

function validateNumbers(value) {
	if (typeof value === "number") check(Number.isFinite(value));
	if (value && typeof value === "object") Object.values(value).forEach(validateNumbers);
}

// Older exports omit vid and keep description fields directly on the blueprint.
export function readBlueprint(raw) {
	check(isObject(raw));
	if (raw.vid == null || raw.vid === 0 || raw.vid === "0") {
		check(["level", "role", "partySize", "abilities", "type"].some(key => has(raw, key)));
		check(raw.type !== "npc" && !raw.system);
		check(raw.abilities == null || Array.isArray(raw.abilities));
		check(raw.traits == null || (Array.isArray(raw.traits) && raw.traits.every(isObject)));
		check(!raw.description && (raw.name == null || typeof raw.name === "string"));
		check(raw.notes == null || typeof raw.notes === "string");
	} else {
		check((raw.vid === 1 || raw.vid === "1") && isObject(raw.description));
		check(["manual", "quickstart"].includes(raw.method));
		check(raw.description.name == null || typeof raw.description.name === "string" || typeof raw.description.name === "number");
		if (raw.method === "quickstart") check(raw.description.role && raw.description.rank);
		else check(raw.abilities || raw.hp || raw.ac || raw.challenge);
		check(raw.display?.image == null || isObject(raw.display.image));
		check(raw.challenge?.custom == null || isObject(raw.challenge.custom));
		for (const key of ["display", "ac", "hp", "speed", "abilities", "savingThrows", "challenge", "senses", "damage", "paragonActions"]) {
			check(raw[key] == null || isObject(raw[key]));
		}
		for (const key of ["tags", "traits", "actions", "bonus_actions", "reactions", "legendaryActions", "lairActions", "notes", "skills", "conditions", "languages", "immunities", "vulnerabilities", "resistances"]) {
			if (raw[key] == null) continue;
			check(Array.isArray(raw[key]) && raw[key].every(isObject));
			for (const entry of raw[key]) {
				for (const field of ["name", "type", "detail"]) {
					check(entry[field] == null || ["string", "number"].includes(typeof entry[field]));
				}
			}
		}
	}
	const b = new Blueprint(raw);
	validateNumbers(b);
	check(["manual", "quickstart"].includes(b.method));
	if (b.method === "quickstart") {
		check(has(roles, b.description.role) && has(ranks, b.description.rank));
		check(b.description.level == null || Number.isSafeInteger(b.description.level));
	}
	for (const order of [b.abilities.quickstart, b.savingThrows.quickstart]) {
		check(Array.isArray(order) && order.length === abilities.length);
		check(abilities.every(key => order.some(entry => entry.ability === key)));
	}
	check(b.savingThrows.manual.every(entry => abilities.includes(entry.ability)));
	for (const skill of b.skills) {
		check(has(labels.skill, skill.name));
		if (skill.name === "custom" && skill.custom.name) check(abilities.includes(skill.custom.ability));
	}
	return b;
}

export function readSingle(contents) {
	check(isObject(contents));
	const record = contents.monster || contents;
	return readBlueprint(record.blueprint || record);
}

export function readCollection(contents) {
	if (Array.isArray(contents)) return contents;
	check(isObject(contents));
	if (has(contents, "vault")) {
		check(Array.isArray(contents.vault));
		return contents.vault;
	}
	return [contents.monster || contents];
}
