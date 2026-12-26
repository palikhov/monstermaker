import { readBlueprint, readCollection } from "./imports.js";

export const catalogs = [
	{ id: "srd-5.1-en", title: "SRD 5.1 · English" },
	{ id: "srd-5.1-ru", title: "SRD 5.1 · Русский" },
	{ id: "srd-5.2-en", title: "SRD 5.2 · English" },
	{ id: "srd-5.2-ru-en", title: "SRD 5.2 · Русские названия, описания на английском" }
];

// Validate the entire file before offering even a partial import.
export function catalogEntries(contents) {
	const records = readCollection(contents);
	if (!records.length) throw new Error("Пустой бестиарий");
	return records.map(record => {
		const blueprint = readBlueprint(record.blueprint || record);
		const { rating, custom } = blueprint.challenge;
		return {
			record,
			name: blueprint.description.name || "Без имени",
			rating: blueprint.method === "manual" ? (rating === "custom" ? custom.rating : rating) : null
		};
	});
}

function localCatalog(path) {
	return new Promise((resolve, reject) => {
		const script = document.createElement("script");
		script.src = path + ".js";
		script.onload = () => {
			script.remove();
			resolve(script.catalog);
		};
		script.onerror = () => {
			script.remove();
			reject(new Error("Не удалось открыть бестиарий"));
		};
		document.head.appendChild(script);
	});
}

export async function loadCatalog(id) {
	if (!catalogs.some(source => source.id === id)) throw new Error("Неизвестный источник");
	const path = "data/" + id + ".json";
	if (location.protocol === "file:") return localCatalog(path);
	const response = await fetch(path);
	if (!response.ok) throw new Error("Бестиарий недоступен");
	return response.json();
}
