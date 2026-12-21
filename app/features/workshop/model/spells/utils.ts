import type { SpellDamageData } from '~character/model';

import type { WorkshopPickerEntry } from '../types';
import type {
  SpellDamageForm,
  SpellDamageRollForm,
  SpellForm,
} from './schemas';
import type {
  SpellLinkOptions,
  SpellLinks,
  SpellSubclassLink,
  SpellSubclassOption,
  SpellTime,
  WorkshopSpell,
} from './types';

import { toOptionalMarkup, toOptionalText } from '../utils';
import {
  SPELL_DEFAULT_SCHOOL,
  SPELL_DEFAULT_TIME_NUMBER,
  SPELL_DEFAULT_TIME_UNIT,
  SPELL_SCHOOL_OPTIONS,
  SPELL_SUBCLASS_MAX_LEVEL,
  SPELL_SUBCLASS_SPELL_LEVEL_TYPE,
  SPELL_TIME_ALTERNATIVE_SEPARATOR,
  SPELL_TIME_CONDITION_SEPARATOR,
  SPELL_TIME_UNIT_OPTIONS,
} from './constants';

/**
 * Код школы по её названию из карточки.
 * @param school - «воплощение»
 */
export function getSpellSchoolValue(school: string): string {
  const normalized = school.trim().toLowerCase();

  return (
    SPELL_SCHOOL_OPTIONS.find((option) => option.detailValue === normalized)
      ?.value ?? SPELL_DEFAULT_SCHOOL
  );
}

/**
 * Код единицы времени по её названию в любой форме.
 * @param name - «минут», «бонусное действие»
 */
function findTimeUnit(name: string): string | undefined {
  const normalized = name.trim().toLowerCase();

  return SPELL_TIME_UNIT_OPTIONS.find((option) =>
    option.names.includes(normalized),
  )?.value;
}

/**
 * Разбирает время накладывания из карточки. Карточка склеивает варианты
 * через «или», а редактор хранит один — берётся первый. Неизвестный вид
 * даёт время нового заклинания.
 * @param time - «1 реакция, которую вы совершаете…»
 */
export function parseSpellTime(time: string): SpellTime {
  const fallback: SpellTime = {
    number: SPELL_DEFAULT_TIME_NUMBER,
    unit: SPELL_DEFAULT_TIME_UNIT,
    condition: '',
  };

  const [first = ''] = time.split(SPELL_TIME_ALTERNATIVE_SEPARATOR);
  const variant = first.trim();

  // «При попадании» пишется без числа
  const unitOnly = findTimeUnit(variant);

  if (unitOnly) {
    return { ...fallback, unit: unitOnly };
  }

  const spaceIndex = variant.indexOf(' ');
  const number = Number(variant.slice(0, spaceIndex));
  const rest = variant.slice(spaceIndex + 1);
  const commaIndex = rest.indexOf(SPELL_TIME_CONDITION_SEPARATOR);
  const unitName = commaIndex < 0 ? rest : rest.slice(0, commaIndex);
  const condition = commaIndex < 0 ? '' : rest.slice(commaIndex + 1).trim();
  const unit = findTimeUnit(unitName);

  if (spaceIndex < 1 || !Number.isInteger(number) || number < 1 || !unit) {
    return fallback;
  }

  return { number, unit, condition };
}

/** Пустой бросок урона для формы. */
export function createSpellDamageRoll(): SpellDamageRollForm {
  return {
    dice: '',
    bonus: 0,
    abilityModifier: false,
    types: [],
    healing: false,
    condition: '',
  };
}

/**
 * Урон заклинания в форме мастерской.
 * @param damage - урон из справочника
 */
export function createSpellDamageForm(
  damage: SpellDamageData | null | undefined,
): SpellDamageForm {
  return {
    rolls: (damage?.rolls ?? []).map((roll) => ({
      dice: roll.dice ?? '',
      bonus: roll.bonus,
      abilityModifier: roll.abilityModifier,
      types: [...roll.types],
      healing: roll.healing,
      condition: roll.condition ?? '',
    })),
    cantripScaling: damage?.cantripScaling ?? false,
    upcastDice: damage?.upcastDice ?? '',
  };
}

/**
 * Урон для запроса: пустые броски отбрасываются, без бросков урона нет.
 * @param form - урон из формы
 */
export function getSpellDamagePayload(
  form: SpellDamageForm,
): SpellDamageData | null {
  const rolls = form.rolls
    .filter((roll) => roll.dice || roll.bonus || roll.abilityModifier)
    .map((roll) => ({
      dice: toOptionalText(roll.dice) ?? null,
      bonus: roll.bonus,
      abilityModifier: roll.abilityModifier,
      types: roll.types,
      healing: roll.healing,
      condition: toOptionalText(roll.condition) ?? null,
    }));

  if (!rolls.length) {
    return null;
  }

  return {
    rolls,
    cantripScaling: form.cantripScaling,
    upcastDice: toOptionalText(form.upcastDice) ?? null,
  };
}

/**
 * Форма заклинания: пустая для создания или заполненная записью.
 * @param spell - запись справочника
 */
export function createSpellForm(spell?: WorkshopSpell): SpellForm {
  const time = parseSpellTime(spell?.time ?? '');

  return {
    name: spell?.name ?? '',
    englishName: spell?.englishName ?? '',
    level: spell?.level ?? 0,
    school: spell ? getSpellSchoolValue(spell.school) : SPELL_DEFAULT_SCHOOL,
    additionalType: spell?.additionalType ?? '',
    ritual: spell?.ritual ?? false,
    concentration: spell?.concentration ?? false,
    verbalComponent: spell?.verbal ?? false,
    somaticComponent: spell?.somatic ?? false,
    // Карточка не говорит, расходуется ли компонент, как и в старом SPA
    consumable: false,
    materialComponent: spell?.material ?? '',
    timeNumber: time.number,
    timeUnit: time.unit,
    timeCondition: time.condition,
    range: spell?.range ?? '',
    duration: spell?.duration ?? '',
    description: spell?.description ?? [],
    upper: spell?.upper ?? [],
    damageType: [...(spell?.damageType ?? [])],
    damage: createSpellDamageForm(spell?.damage),
  };
}

/**
 * Тело запроса сохранения: пустые необязательные поля не отправляются.
 * @param form - проверенная форма
 * @param source - аббревиатура книги-источника
 * @param links - классы, подклассы и расы; без них связи не меняются
 * @param isDamageTypeKnown - типы урона загружены; иначе бэкенд их не трогает
 */
export function getSpellPayload(
  form: SpellForm,
  source: string | undefined,
  links?: SpellLinks,
  isDamageTypeKnown = true,
): Record<string, unknown> {
  return {
    ...form,
    ...links,
    damageType: isDamageTypeKnown ? form.damageType : undefined,
    source: toOptionalText(source),
    additionalType: toOptionalText(form.additionalType),
    materialComponent: toOptionalText(form.materialComponent),
    timeCondition: toOptionalText(form.timeCondition),
    upper: toOptionalMarkup(form.upper),
    damage: getSpellDamagePayload(form.damage),
  };
}

/**
 * Уровень нового подкласса в таблице заклинаний. По уровням заклинаний —
 * сам круг; по уровням класса — уровень полного заклинателя, на котором
 * открывается этот круг (1, 3, 5…). Заговор считается первым кругом.
 * @param spellLevel - круг заклинания
 * @param subclass - подкласс
 */
export function getDefaultSubclassLevel(
  spellLevel: number,
  subclass: SpellSubclassOption,
): number {
  const circle = Math.max(spellLevel, 1);

  if (subclass.spellLevelType === SPELL_SUBCLASS_SPELL_LEVEL_TYPE) {
    return circle;
  }

  return Math.min(circle * 2 - 1, SPELL_SUBCLASS_MAX_LEVEL);
}

/**
 * Подклассы после выбора в окне: оставшиеся сохраняют уровень и порядок,
 * новые добавляются в конец с уровнем по кругу заклинания.
 * @param links - подклассы до выбора
 * @param archetypeIds - выбранные подклассы
 * @param spellLevel - круг заклинания
 * @param subclasses - подклассы для выбора
 */
export function mergeSubclassLinks(
  links: Array<SpellSubclassLink>,
  archetypeIds: Array<number>,
  spellLevel: number,
  subclasses: Array<SpellSubclassOption>,
): Array<SpellSubclassLink> {
  const selected = new Set(archetypeIds);
  const kept = links.filter((link) => selected.has(link.archetypeId));
  const keptIds = new Set(kept.map((link) => link.archetypeId));
  const subclassesById = new Map(subclasses.map((item) => [item.id, item]));

  const added = archetypeIds
    .filter((id) => !keptIds.has(id))
    .map((id) => subclassesById.get(id))
    .filter((item): item is SpellSubclassOption => item !== undefined)
    .map((item) => ({
      archetypeId: item.id,
      level: getDefaultSubclassLevel(spellLevel, item),
    }));

  return [...kept, ...added];
}

/**
 * Записи окна выбора: классы, подклассы и расы.
 * @param options - списки для привязки заклинания
 */
export function getSpellPickerEntries(options: SpellLinkOptions): {
  classes: Array<WorkshopPickerEntry>;
  subclasses: Array<WorkshopPickerEntry>;
  races: Array<WorkshopPickerEntry>;
} {
  return {
    classes: options.classes.map((item) => ({
      id: item.id,
      name: item.name,
      englishName: item.englishName,
      source: item.source,
    })),
    subclasses: options.subclasses.map((item) => ({
      id: item.id,
      name: `${item.className}: ${item.name}`,
      englishName: item.englishName,
      source: item.source,
      group: item.className,
    })),
    races: options.races.map((item) => ({
      id: item.id,
      name: item.parentName ? `${item.parentName}: ${item.name}` : item.name,
      englishName: item.englishName,
      source: item.source,
      group: item.parentName ?? item.name,
    })),
  };
}
