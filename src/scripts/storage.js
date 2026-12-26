import { readStored, writeStored, clearStored } from "./persistence.js";
import { isObject, readBlueprint } from "./imports.js";
import Blueprint from './classes/blueprint.js';
import Challenge from './classes/challenge.js';
import DEFAULT_RANKS from './consts/default_ranks.js';
import DEFAULT_ROLES from './consts/default_roles.js';
import DEFAULT_TRAITS from './consts/default_traits.js';

/**
 * A storage container for the site data.
 */
const Storage = (function() {

	let data = {
		laboratory: getDefaultLaboratory(),
		fragments: {
			challenges: getDefaultChallenges(),
			roles: getDefaultRoles(),
			ranks: getDefaultRanks(),
			traits: getDefaultTraits()
		},
		vault: {
			id: 0,
			monsters: getDefaultMonsters()
		},
		settings: getDefaultSettings()
	}

	/**
	 * Get the default laboratory details.
	 */
	function getDefaultLaboratory() {
		let blueprint = new Blueprint();
		blueprint.setSpeedNormal("30 ft.");
		blueprint.setLanguages([
			{
				name: "common",
				custom: null
			}
		]);
		blueprint.setTraits([
			{
				name: "(Атакующий) Дикое нападение",
				detail: "Один раз за ход добавьте свой уровень к урону от атаки."
			}, {
				name: "Сдвиг",
				detail: "Вы можете совершить _Отход_ бонусным действием."
			}
		]);
		blueprint.setActions([
			{
				name: "Размах",
				detail: "_Атака оружием ближнего боя:_ [attack] против КЗ. _Попадание:_ [damage, d4] рубящего урона."
			}, {
				name: "Опрокинуть",
				detail: "_Атака оружием ближнего боя:_ [dc-primary] против Силы. _Попадание:_ цель сдвинута на до 10 футов от Вас."
			}
		]);
		blueprint.setBonusActions([]);
		return {
			blueprint: blueprint,
			display: {}
		};
	}

	/**
	 * Get the default monster challenges.
	 */
	function getDefaultChallenges() {
		return [
			new Challenge(0, 2, 10),
			new Challenge("1/8", 2, 25),
			new Challenge("1/4", 2, 50),
			new Challenge("1/2", 2, 100),
			new Challenge(1, 2, 200),
			new Challenge(2, 2, 450),
			new Challenge(3, 2, 700),
			new Challenge(4, 2, 1100),
			new Challenge(5, 2, 1800),
			new Challenge(6, 3, 2300),
			new Challenge(7, 3, 2900),
			new Challenge(8, 3, 3900),
			new Challenge(9, 3, 5000),
			new Challenge(10, 4, 5900),
			new Challenge(11, 4, 7200),
			new Challenge(12, 4, 8400),
			new Challenge(13, 5, 10000),
			new Challenge(14, 5, 11500),
			new Challenge(15, 5, 13000),
			new Challenge(16, 5, 15000),
			new Challenge(17, 6, 18000),
			new Challenge(18, 6, 20000),
			new Challenge(19, 6, 22000),
			new Challenge(20, 6, 25000),
			new Challenge(21, 7, 33000),
			new Challenge(22, 7, 41000),
			new Challenge(23, 7, 50000),
			new Challenge(24, 7, 62000),
			new Challenge(25, 8, 75000),
			new Challenge(26, 8, 90000),
			new Challenge(27, 8, 105000),
			new Challenge(28, 8, 120000),
			new Challenge(29, 9, 135000),
			new Challenge(30, 9, 155000)
		];
	}

	/**
	 * Get the default monster roles.
	 */
	function getDefaultRoles() {
		return DEFAULT_ROLES;
	}

	/**
	 * Get the default monster ranks.
	 */
	function getDefaultRanks() {
		return DEFAULT_RANKS;
	}

	/**
	 * Get the default monster traits.
	 */
	function getDefaultTraits() {
		return DEFAULT_TRAITS;
	}

	/**
	 * Get the default vaulted monsters.
	 */
	function getDefaultMonsters() {
		return [];
	}

	/**
	 * Get the default user settings.
	 */
	function getDefaultSettings() {
		return {
			theme: {
				monster: "diamond"
			},
			defence: "disabled"
		};
	}

	/**
	 * Load the storage details from localStorage, or use defaults if no data exists.
	 */
	function load() {
		data.settings = readStored("settings", settings => {
			if (!isObject(settings) || !isObject(settings.theme) || typeof settings.theme.monster !== "string") {
				throw new TypeError("settings");
			}
			return { ...getDefaultSettings(), ...settings };
		}, getDefaultSettings);

		data.laboratory = readStored("laboratory", entry => ({
			blueprint: readBlueprint(entry.blueprint),
			display: isObject(entry.display) ? entry.display : {}
		}), getDefaultLaboratory);

		data.vault.monsters = readStored("monsters", readVault, getDefaultMonsters,
			(records, backup = []) => readVault(records, new Map(backup.map(row => [row.id, row]))));
		refreshVaultId();
	}

	function readVault(records, fallback = null) {
		if (!Array.isArray(records)) throw new TypeError("vault");
		const ids = new Set();
		const result = [];
		for (const record of records) {
			try {
				const id = Number(record.id);
				if (!Number.isSafeInteger(id) || id < 0 || ids.has(id)) throw new TypeError("id");
				result.push({ id, created: record.created, updated: record.updated, blueprint: readBlueprint(record.blueprint) });
				ids.add(id);
			} catch (error) {
				if (!fallback) throw error;
				// Recover only the broken row. Keep newer rows and respect deletions.
				const id = Number(record?.id);
				if (fallback.has(id) && !ids.has(id)) {
					result.push(fallback.get(id));
					ids.add(id);
				}
			}
		}
		return result;
	}

	function clear() {
		if (!clearStored()) return false;
		data.laboratory = getDefaultLaboratory();
		data.settings = getDefaultSettings();
		data.vault.monsters = [];
		data.vault.id = 1;
		return true;
	}

	/**
	 * Gets the laboratory blueprint.
	 */
	function getLaboratoryBlueprint() {
		return data.laboratory.blueprint;
	}

	/**
	 * Sets the laboratory blueprint and updates localStorage.
	 * @param {object} blueprint - The new laboratory blueprint.
	 */
	function setLaboratoryBlueprint(blueprint, display = data.laboratory.display) {
		const next = { blueprint, display };
		if (!writeStored("laboratory", next, blueprint !== data.laboratory.blueprint)) return false;
		data.laboratory = next;
		return true;
	}

	function getLaboratoryDisplay() {
		return { ...data.laboratory.display };
	}

	function setLaboratoryDisplay(display) {
		return setLaboratoryBlueprint(data.laboratory.blueprint, display);
	}

	/**
	 * Gets the challenge fragments.
	 */
	function getChallenges() {
		return data.fragments.challenges;
	}

	/**
	 * Gets the role fragments.
	 */
	function getRoles() {
		return data.fragments.roles;
	}

	/**
	 * Gets the rank fragments.
	 */
	function getRanks() {
		return data.fragments.ranks;
	}

	/**
	 * Gets the trait fragments.
	 */
	function getTraits() {
		return data.fragments.traits;
	}

	/**
	 * Gets a specific trait fragment.
	 */
	function getTrait(id) {
		return data.fragments.traits.find(x => x.id == id);
	}

	/**
	 * Gets the vaulted monsters blueprints.
	 */
	function getMonsters() {
		return data.vault.monsters;
	}

	/**
	 * Sets the vaulted monster collection.
	 */
	function setMonsters(monsters) {
		if (!writeStored("monsters", monsters)) return false;
		data.vault.monsters = monsters;
		refreshVaultId();
		return true;
	}

	function refreshVaultId() {
		data.vault.id = data.vault.monsters.reduce((next, row) => Math.max(next, row.id + 1), 1);
	}

	function getMonster(id) {
		return data.vault.monsters.find(row => row.id == id) || null;
	}

	function deleteMonster(id) {
		return setMonsters(data.vault.monsters.filter(row => row.id != id));
	}

	function saveMonster(blueprint) {
		const id = data.vault.id;
		const now = Date.now();
		const row = { id, blueprint: new Blueprint(blueprint), created: now, updated: now };
		return setMonsters([...data.vault.monsters, row]) ? id : null;
	}

	function importMonsters(records) {
		// Validate the entire batch before assigning any IDs or changing the vault.
		const additions = records.map((record, index) => ({
			id: data.vault.id + index,
			blueprint: readBlueprint(record.blueprint || record),
			created: record.created ?? Date.now(),
			updated: record.updated ?? Date.now()
		}));
		return setMonsters([...data.vault.monsters, ...additions]);
	}

	function importMonster(record) {
		return importMonsters([record]);
	}

	function updateMonster(id, blueprint) {
		const row = getMonster(id);
		if (!row) return false;
		const updated = { ...row, blueprint, updated: Date.now() };
		return setMonsters(data.vault.monsters.map(entry => entry === row ? updated : entry));
	}

	function getSettings() {
		return data.settings;
	}

	function setSettings(settings) {
		if (!writeStored("settings", settings)) return false;
		data.settings = settings;
		return true;
	}

	return {
		load: load,
		clear: clear,
		getDefaultLaboratory: getDefaultLaboratory,
		getLaboratoryBlueprint: getLaboratoryBlueprint,
		setLaboratoryBlueprint: setLaboratoryBlueprint,
		getLaboratoryDisplay: getLaboratoryDisplay,
		setLaboratoryDisplay: setLaboratoryDisplay,
		getChallenges: getChallenges,
		getRoles: getRoles,
		getRanks: getRanks,
		getTraits: getTraits,
		getTrait: getTrait,
		getMonsters: getMonsters,
		setMonsters: setMonsters,
		getMonster: getMonster,
		deleteMonster: deleteMonster,
		saveMonster: saveMonster,
		importMonsters: importMonsters,
		importMonster: importMonster,
		updateMonster: updateMonster,
		getSettings: getSettings,
		setSettings: setSettings
	}
})();

export default Storage;
