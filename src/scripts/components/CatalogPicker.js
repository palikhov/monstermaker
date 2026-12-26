import { catalogEntries, loadCatalog } from "../catalogs.js";
import Storage from "../storage.js";

const normalizeName = name => String(name || "").trim().toLowerCase().replace(/ё/g, "е");

export default function attachCatalogPicker(modal, onImport) {
	const source = modal.find("#catalog-source");
	const file = modal.find("#catalog-file");
	const search = modal.find("#catalog-search");
	const skip = modal.find("#catalog-skip");
	const all = modal.find("#catalog-all");
	const list = modal.find(".catalog-list");
	const confirm = modal.find(".btn-confirm");
	const status = modal.find(".catalog-status");
	const retry = modal.find(".catalog-retry");
	let generation = 0, entries = [], selection = [], existing;
	let ready = false;

	function update() {
		const query = normalizeName(search.val());
		const skipExisting = skip.prop("checked");
		selection = [];
		let visible = 0;
		for (const entry of entries) {
			const match = entry.key.includes(query) && !(skipExisting && existing.has(entry.key));
			entry.label.hidden = !match;
			if (!match) continue;
			visible++;
			if (entry.box.checked) selection.push(entry.record);
		}
		all.prop("checked", visible > 0 && selection.length === visible)
			.prop("indeterminate", selection.length > 0 && selection.length < visible)
			.prop("disabled", !visible);
		confirm.prop("disabled", !ready || !selection.length);
		status.text("Найдено " + visible + " из " + entries.length + " · Выбрано " + selection.length);
	}

	function reset() {
		generation++;
		entries = [];
		selection = [];
		list.empty();
		search.val("");
		skip.prop("checked", false);
		confirm.prop("disabled", true);
		modal.find(".catalog-selection").prop("hidden", true);
		retry.prop("hidden", true);
		status.removeClass("text-danger").empty();
	}

	async function load() {
		reset();
		const request = generation;
		const id = source.val();
		const custom = id === "custom";
		modal.find(".catalog-custom").prop("hidden", !custom);
		const selected = file[0].files[0];
		if (!id || (custom && !selected)) return;
		status.text("Загрузка бестиария…");
		try {
			const contents = custom ? JSON.parse((await selected.text()).replace(/^\uFEFF/, "")) : await loadCatalog(id);
			// A different source may have been selected while the file was loading.
			if (request !== generation || !modal[0].isConnected) return;
			entries = catalogEntries(contents);
			existing = new Set(Storage.getMonsters().map(row => normalizeName(row.blueprint.description.name)));
			const fragment = document.createDocumentFragment();
			for (const entry of entries) {
				entry.key = normalizeName(entry.name);
				entry.box = document.createElement("input");
				entry.box.type = "checkbox";
				entry.box.checked = true;
				entry.label = document.createElement("label");
				entry.label.append(entry.box, entry.name);
				if (entry.rating != null) {
					const rating = document.createElement("small");
					rating.textContent = "ПО " + entry.rating;
					entry.label.append(rating);
				}
				fragment.append(entry.label);
			}
			list.append(fragment);
			modal.find(".catalog-selection").prop("hidden", false);
			update();
		} catch {
			if (request !== generation) return;
			status.addClass("text-danger").text(custom
				? "Проверьте формат файла. Нужен непустой бестиарий Monster Maker в JSON."
				: "Не удалось загрузить бестиарий. Попробуйте ещё раз.");
			retry.prop("hidden", custom);
		}
	}

	source.on("change", () => { file.val(""); load(); });
	file.on("change", load);
	retry.on("click", load);
	search.on("input", update);
	skip.on("change", update);
	all.on("change", () => {
		for (const entry of entries) {
			if (!entry.label.hidden) entry.box.checked = all.prop("checked");
		}
		update();
	});
	list.on("change", "input", update);
	modal.on("hide.bs.modal", reset);
	modal.on("shown.bs.modal", () => {
		ready = true;
		confirm.prop("disabled", !selection.length);
	});
	modal.on("show.bs.modal", () => {
		ready = false;
		source.val("").trigger("change");
	});
	confirm.on("click", () => {
		if (!selection.length) return;
		const records = selection;
		confirm.prop("disabled", true);
		modal.one("hidden.bs.modal", () => onImport(records)).modal("hide");
	});
}
