import { foundryActor } from './foundry.js';
import Frankenstein from './frankenstein.js';

/**
 * Data exporters and converters.
 */
const Exporters = (function(){

	function blueprintToImprovedInitiative(blueprint) {
		let monster = Frankenstein.createMonster(blueprint);
		return {
			Name: monster.getName(),
			Source: "Создатель Чудовищ КиЧ",
			Type: monster.getType(),
			HP: {
				Value: monster.getHpAverage(),
				Notes: monster.getHpRoll() == null ? "" : monster.getHpRoll()
			},
			AC: {
				Value: monster.getAcValue(),
				Notes: monster.getAcType() == null ? "" : monster.getAcType()
			},
			InitiativeModifier: 0,
			InitiativeAdvantage: false,
			Speed: monster.getSpeeds().filter(x => x.value != "—").map(function(x) {
				return x.type + " " + x.value;
			}),
			Abilities: {
				Str: monster.getAbilityStr().score,
				Dex: monster.getAbilityDex().score,
				Con: monster.getAbilityCon().score,
				Int: monster.getAbilityInt().score,
				Wis: monster.getAbilityWis().score,
				Cha: monster.getAbilityCha().score
			},
			DamageVulnerabilities: monster.getVulnerabilities(),
			DamageResistances: monster.getResistances(),
			DamageImmunities: monster.getImmunities(),
			ConditionImmunities: monster.getConditions(),
			Saves: monster.getSavingThrows().map(function(x) {
				return {
					Name: x.ability,
					Modifier: x.modifier
				}
			}),
			Skills: monster.getSkills().map(function(x) {
				return {
					Name: x.name,
					Modifier: x.modifier
				}
			}),
			Senses: monster.getSenses().filter(x => x.type != "пассивное Восприятие").map(function(x) {
				return x.type + " " + x.value;
			}),
			Languages: monster.getLanguages().filter(x => x != "—"),
			Challenge: monster.getChallengeRating(),
			Traits: monster.getTraits().map(function(x) {
				return {
					Name: x.name,
					Content: x.detail,
					Usage: ""
				}
			}),
			Actions: monster.getActions().concat(monster.getBonusActions().map(action => ({
				...action, name: "Бонусное действие — " + (action.name || "")
			}))).map(function(x) {
				return {
					Name: x.name,
					Content: x.detail,
					Usage: ""
				}
			}),
			Reactions: monster.getReactions().map(function(x) {
				return {
					Name: x.name,
					Content: x.detail,
					Usage: ""
				}
			}),
			LegendaryActions: monster.getLegendaryActions().map(function(x) {
				return {
					Name: x.name,
					Content: x.detail,
					Usage: ""
				}
			}),
			Description: "",
			Player: "",
			Version: "2.5.1",
			ImageURL: monster.getImageUrl() == null ? "" : monster.getImageUrl()
		};
	}

	function blueprintToFoundry(blueprint) {
		return foundryActor(Frankenstein.createMonster(blueprint), blueprint);
	}

	function blueprintToGMBinder(blueprint) {
		let monster = Frankenstein.createMonster(blueprint);
		return Handlebars.templates["MonsterGMBinder"](monster);
	}

	return {
		blueprintToImprovedInitiative: blueprintToImprovedInitiative,
		blueprintToFoundry: blueprintToFoundry,
		blueprintToGMBinder: blueprintToGMBinder
	}
})();

export default Exporters;
