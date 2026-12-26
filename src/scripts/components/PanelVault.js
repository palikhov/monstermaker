import Component from './Component.js';
import Frankenstein from '../frankenstein.js';
import Storage from '../storage.js';
import Helpers from '../helpers.js';
import Router from '../router.js';
import { readCollection } from '../imports.js';
import Files from '../files.js';
import Tracking from '../tracking.js';
import SRD_MONSTERS from '../consts/srd_monsters.js';

/**
 * A component for managing a list of saved monsters.
 */
class PanelVault extends Component {

	/**
	 * Create a new monster vault panel.
	 * @param {object} options - Component details, such as element/data/children.
	 */
	constructor(options) {
		super(options);

		this.data.monsters = this.vaultRows();
		this.table = null;
	}

	// Render derived profiles separately. Persist only the source records.
	vaultRows() {
		return Storage.getMonsters().map(row => ({
			...row, monster: Frankenstein.createVaultMonster(row.blueprint)
		}));
	}

	importRows(records) {
		if (!Storage.importMonsters(records)) return;
		this.data.monsters = this.vaultRows();
		this.table.clear().rows.add(this.data.monsters).draw();
		$("#modal-imported-monsters .count").text(records.length);
		$("#modal-imported-monsters").modal("show");
	}

	/**
	 * Render the list of monsters.
	 */
	renderComponent() {
		$(this.el).html(Handlebars.templates["PanelVault"](this.data));
		this.table = $("#table-monsters").DataTable({
			dom: '<"top"lf><"content"rt><"bottom"ip>',
			lengthMenu: [
					[ 10, 25, 50, 100, -1 ],
					[ 'Показать 10', 'Показать 25', 'Показать 50', 'Показать 100', 'Показать всех' ]
			],
			stateSave: true,
			language: {
				sInfo: "Показано от _START_ до _END_ из _TOTAL_ существ всего",
				sInfoEmpty: "Показано от 0 до 0 из 0 существ всего",
				sInfoFiltered: "(отфильтровано из _MAX_ существ всего)",
				sLengthMenu: "_MENU_",
				sZeroRecords: "Не найдено существ",
				search: "",
				paginate: {
					previous: "&lt;",
					next: "&gt;"
				}
			},
			data: this.data.monsters,
			columns: [
				{ data: 'id', className: 'col-id', title: "ID", type: "num" },
				{ data: 'monster.description.name', className: 'col-name', render: $.fn.dataTable.render.text(), title: "Имя" },
				{ data: 'monster.tags', className: 'col-description', title: "Описание" },
				{ data: 'monster.ac.value', className: 'col-ac-hp', title: "КЗ и хиты" },
				{ data: 'monster.description.role', className: 'col-role-rank', title: "Роль и ранг" },
				{ data: 'monster.description.level', className: 'col-level', title: "Ур", type: "num" },
				{ data: 'monster.description.role', className: 'col-role', title: "Роль" },
				{ data: 'monster.description.rank', className: 'col-rank', title: "Ранг" },
				{ data: 'monster.challenge.rating', className: 'col-cr', title: "ПО", type: "num" },
				{ data: 'monster.ac.value', className: 'col-ac', title: "КЗ", type: "num" },
				{ data: 'monster.hp.average', className: 'col-hp', title: "Хиты", type: "num" }
			],
			columnDefs: [
				{
					targets: [2],
					render: function(data, type, row) {
						return Handlebars.escapeExpression(Helpers.formatMonsterDescription(row.monster.description.size, row.monster.description.type, row.monster.tags, row.monster.description.alignment));
					}
				}, {
					targets: [4],
					render: function(data, type, row) {
						return (row.monster.method == "manual") ? "—" : (row.monster.description.role + " " + row.monster.description.rank + ((row.monster.description.rank == "solo") ? " vs " + row.monster.description.players : ""));
					}
				}, {
					targets: [3],
					render: function(data, type, row) {
						return row.monster.ac.value + " КЗ, " + row.monster.hp.average + " хиты";
					}
				}, {
					targets: [5, 9, 10],
					render: function(data, type, row) {
						switch (data) {
							case "—":
								return 0;
							default:
								return data;
						}
					}
				}, {
					targets: [7],
					render: function(data, type, row) {
						return (data == "solo") ? data + " vs " + row.monster.description.players : data;
					}
				}, {
					targets: [8],
					render: function(data, type, row) {
						switch (data) {
							case "—":
								return 0;
							case "1/8":
								return 1/8;
							case "1/4":
								return 1/4;
							case "1/2":
								return 1/2;
							default:
								return Handlebars.escapeExpression(data);
						}
					}
				}
			],
			fixedColumns: true,
			autoWidth: false,
			order: [ 0, 'asc' ],
			deferRender: true,
			createdRow: function( row, data, dataIndex ) {
				$(row).html("<td colspan='11'>" + Handlebars.templates["PanelVaultRow"](data) + "</td>");
			}
		});

		// Show any passthrough modals
		if (this.data.passthroughData != null && this.data.passthroughData.showModal != null) {
			$("#" + this.data.passthroughData.showModal).modal("show");
			this.data.passthroughData = null;
		}
	}

	attachListeners() {

		// Open edit panel on monster click
		let table = this.table;
		$(this.el + ' .dataTable').on('click', 'tbody tr', function() {
			const row = table.row(this).data();
			if (row) Router.setUrl("/vault/" + row.id);
		});

		// Empty the vault by deleting all monsters
		$(this.el).on("click", "#modal-empty .btn-confirm", function() {
			$("#modal-empty").one("hidden.bs.modal", function() {
				if (!Storage.setMonsters([])) return;
				this.table.clear().draw();
			}.bind(this));
			Tracking.sendEvent('vault', 'click-empty');
		}.bind(this));

		// Empty the vault by deleting all monsters
		$(this.el).on("click", ".btn-export-to-json", function() {
			this.exportVault();
			Tracking.sendEvent('vault', 'click-export-json');
		}.bind(this));

		// Import monsters into the vault
		$(this.el).on("click", ".btn-import-from-json", function() {
			$("#vault-import-file").click();
			Tracking.sendEvent('vault', 'click-import-json');
		}.bind(this));

		// Import SRD monsters into the vault
		$(this.el).on("click", ".btn-import-srd", function() {
			$("#modal-import-srd-monsters").modal("show");
		});

		// Import srd monsters into the vault
		$(this.el).on("click", "#modal-import-srd-monsters .btn-confirm", function() {
			this.importRows(SRD_MONSTERS);
			Tracking.sendEvent('vault', 'click-import-srd');
		}.bind(this));

		$("#vault-import-file").change(e => {
			Files.loadJson(e.target, "#modal-import-monsters-failure", contents => {
				this.importRows(readCollection(contents));
			});
		});
	}

	/**
	 * Clear the datatable.
	 */
	clearComponent() {
		if (this.table != null) {
			this.table.destroy();
			this.table = null;
		}
	}

	/**
	 * Exports the monster vault to a json file.
	 */
	exportVault() {
		Files.saveJson("monster_vault", { vault: Storage.getMonsters() });
	}
}

export default PanelVault;
