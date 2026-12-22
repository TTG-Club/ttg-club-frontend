import type { ClassDetail } from '~character/model';

import type { ArchetypeForm, ClassForm } from './schemas';
import type {
  ClassTableColumn,
  ClassTrait,
  ClassTraitOption,
  ClassTraitOptionList,
  ClassTraitOptionsChoice,
  ClassTraitOptionsStep,
  ClassTraitScaling,
  WorkshopArchetype,
  WorkshopClass,
} from './types';

import { WORKSHOP_EDIT_SUFFIX, WORKSHOP_ROUTE } from '../constants';
import {
  copyMechanicsFields,
  getMechanicsFieldsPayload,
  MECHANICS_KIND,
} from '../mechanics';
import { toOptionalMarkup, toOptionalNumber, toOptionalText } from '../utils';
import {
  CLASS_DEFAULT,
  CLASS_LEVELS,
  CLASSES_REFERENCE_PATH,
  CLASSES_WORKSHOP_KEY,
  EMPTY_CLASS_TABLE_VALUE,
} from './constants';
import {
  getStartingEquipmentPayload,
  toStartingEquipmentForm,
} from './startingEquipment';

/** Новое умение первого уровня. */
export function createClassTrait(): ClassTrait {
  return {
    name: '',
    suffix: '',
    level: CLASS_DEFAULT.level,
    description: [],
    optional: false,
    child: '',
    scaling: [],
    optionLists: [],
    ...copyMechanicsFields(),
  };
}

/** Новый пустой список вариантов умения. */
export function createClassTraitOptionList(): ClassTraitOptionList {
  return {
    type: '',
    name: '',
    options: [],
    choice: null,
  };
}

/** Новый вариант умения. */
export function createClassTraitOption(): ClassTraitOption {
  return {
    name: '',
    englishName: '',
    altName: '',
    level: null,
    prerequisite: '',
    additional: '',
    description: [],
    repeatable: false,
    hideInSubclasses: false,
    source: '',
    page: null,
    ...copyMechanicsFields(),
  };
}

/**
 * Новая ступень роста количества: на уровень позже последней, на один
 * вариант больше.
 * @param choice - выбор из вариантов
 * @param traitLevel - уровень умения
 */
export function createClassTraitOptionsStep(
  choice: ClassTraitOptionsChoice,
  traitLevel: number,
): ClassTraitOptionsStep {
  const last = choice.scaling.at(-1);

  return {
    level: Math.min(CLASS_LEVELS.length, (last?.level ?? traitLevel) + 1),
    count: (last?.count ?? choice.count) + 1,
  };
}

/**
 * Новый уровень роста: на уровень позже последнего, чтобы ряд «8, 12, 16»
 * набирался без возврата к первому уровню.
 * @param scaling - уже заведённый рост
 * @param traitLevel - уровень самого умения
 */
export function createClassTraitScaling(
  scaling: ReadonlyArray<ClassTraitScaling>,
  traitLevel: number,
): ClassTraitScaling {
  const last = scaling.at(-1)?.level ?? traitLevel;

  return {
    level: Math.min(CLASS_LEVELS.length, last + 1),
    name: '',
    additional: '',
    description: [],
    hideInSubclasses: false,
  };
}

/** Новая колонка таблицы: пустые ячейки на всех уровнях. */
export function createClassTableColumn(): ClassTableColumn {
  return {
    name: '',
    prefix: '',
    suffix: '',
    levels: CLASS_LEVELS.map(() => EMPTY_CLASS_TABLE_VALUE),
  };
}

/**
 * Копия умений для формы.
 * @param traits - умения записи
 */
function copyTraits(traits: ReadonlyArray<ClassTrait>): Array<ClassTrait> {
  return traits.map((trait) => ({
    ...trait,
    description: [...trait.description],
    scaling: trait.scaling.map((row) => ({
      ...row,
      description: [...row.description],
    })),
    optionLists: trait.optionLists.map((list) => ({
      ...list,
      options: list.options.map((option) => ({
        ...option,
        description: [...option.description],
        ...copyMechanicsFields(option),
      })),
      choice: list.choice
        ? {
            ...list.choice,
            scaling: list.choice.scaling.map((step) => ({ ...step })),
          }
        : null,
    })),
    ...copyMechanicsFields(trait),
  }));
}

/**
 * Копия колонок для формы.
 * @param columns - колонки записи
 */
function copyColumns(
  columns: ReadonlyArray<ClassTableColumn>,
): Array<ClassTableColumn> {
  return columns.map((column) => ({ ...column, levels: [...column.levels] }));
}

/**
 * Список вариантов умения для бэкенда: пустые поля не отправляются, ступени
 * роста выбора — по уровню.
 * @param list - проверенный список
 */
function getOptionListPayload(
  list: ClassTraitOptionList,
): Record<string, unknown> {
  return {
    type: toOptionalText(list.type),
    name: toOptionalText(list.name),
    options: list.options.map((option) => ({
      ...option,
      name: option.name.trim(),
      englishName: option.englishName.trim(),
      altName: toOptionalText(option.altName),
      prerequisite: toOptionalText(option.prerequisite),
      additional: toOptionalText(option.additional),
      description: option.description.filter((block) => block.trim()),
      source: toOptionalText(option.source),
      ...getMechanicsFieldsPayload(option, MECHANICS_KIND.class),
    })),
    choice: list.choice
      ? {
          label: toOptionalText(list.choice.label),
          count: list.choice.count,
          scaling: [...list.choice.scaling].sort(
            (left, right) => left.level - right.level,
          ),
        }
      : null,
  };
}

/**
 * Умения для бэкенда: пустые суффикс и якорь не отправляются.
 * @param traits - проверенные умения
 */
function getTraitsPayload(
  traits: ReadonlyArray<ClassTrait>,
): Array<Record<string, unknown>> {
  return traits.map((trait) => ({
    ...trait,
    name: trait.name.trim(),
    suffix: toOptionalText(trait.suffix),
    description: [...trait.description],
    child: toOptionalText(trait.child),
    scaling: [...trait.scaling]
      .sort((left, right) => left.level - right.level)
      .map((row) => ({
        level: row.level,
        name: toOptionalText(row.name),
        additional: toOptionalText(row.additional),
        description: row.description.filter((block) => block.trim()),
        hideInSubclasses: row.hideInSubclasses,
      })),
    // Списки вариантов уходят всегда: по ним бэкенд отличает новую форму от старой
    optionLists: trait.optionLists.map(getOptionListPayload),
    ...getMechanicsFieldsPayload(trait, MECHANICS_KIND.class),
  }));
}

/**
 * Колонки для бэкенда: пустая ячейка уходит нулём, его карточка покажет
 * как «—».
 * @param columns - проверенные колонки
 */
function getColumnsPayload(
  columns: ReadonlyArray<ClassTableColumn>,
): Array<Record<string, unknown>> {
  return columns.map((column) => ({
    ...column,
    name: column.name.trim(),
    prefix: toOptionalText(column.prefix),
    suffix: toOptionalText(column.suffix),
    levels: column.levels.map((value) => value ?? EMPTY_CLASS_TABLE_VALUE),
  }));
}

/**
 * Форма класса: значения старого SPA для создания или заполненная записью.
 * @param heroClass - запись справочника
 */
export function createClassForm(heroClass?: WorkshopClass): ClassForm {
  return {
    name: heroClass?.name ?? '',
    englishName: heroClass?.englishName ?? '',
    accusativeName: heroClass?.accusativeName ?? '',
    diceHp: heroClass?.diceHp ?? CLASS_DEFAULT.diceHp,
    primaryAbilities: [...(heroClass?.primaryAbilities ?? [])],
    savingThrows: heroClass?.savingThrows ?? '',
    skillAvailableCount: heroClass?.skillAvailableCount ?? 0,
    availableSkills: [...(heroClass?.availableSkills ?? [])],
    spellcasterType:
      heroClass?.spellcasterType ?? CLASS_DEFAULT.spellcasterType,
    spellAbility: heroClass?.spellAbility || undefined,
    archetypeName: heroClass?.archetypeName ?? '',
    enabledArhitypeLevel: heroClass?.enabledArhitypeLevel ?? 0,
    optionType: heroClass?.optionType || undefined,
    slotsReset: heroClass?.slotsReset || undefined,
    icon: heroClass?.icon ?? '',
    page: heroClass?.page ?? null,
    sidekick: heroClass?.sidekick ?? false,
    armor: [...(heroClass?.armor ?? [])],
    weapon: [...(heroClass?.weapon ?? [])],
    tools: [...(heroClass?.tools ?? [])],
    equipment: [...(heroClass?.equipment ?? [])],
    startingEquipment: toStartingEquipmentForm(
      heroClass?.startingEquipment ?? [],
    ),
    description: [...(heroClass?.description ?? [])],
    classTraits: copyTraits(heroClass?.classTraits ?? []),
    tableColumns: copyColumns(heroClass?.tableColumns ?? []),
    ...copyMechanicsFields(heroClass),
  };
}

/**
 * Тело запроса сохранения класса: пустые необязательные поля не
 * отправляются.
 * @param form - проверенная форма
 * @param source - аббревиатура книги-источника
 */
export function getClassPayload(
  form: ClassForm,
  source: string | undefined,
): Record<string, unknown> {
  return {
    ...form,
    source: toOptionalText(source),
    accusativeName: toOptionalText(form.accusativeName),
    savingThrows: toOptionalText(form.savingThrows),
    spellAbility: toOptionalText(form.spellAbility),
    archetypeName: toOptionalText(form.archetypeName),
    optionType: toOptionalText(form.optionType),
    slotsReset: toOptionalText(form.slotsReset),
    icon: toOptionalText(form.icon),
    page: toOptionalNumber(form.page),
    armor: toOptionalMarkup(form.armor),
    weapon: toOptionalMarkup(form.weapon),
    tools: toOptionalMarkup(form.tools),
    equipment: toOptionalMarkup(form.equipment),
    // Отправляется всегда: пустой список снимает снаряжение, заполненное раньше
    startingEquipment: getStartingEquipmentPayload(form.startingEquipment),
    classTraits: getTraitsPayload(form.classTraits),
    tableColumns: getColumnsPayload(form.tableColumns),
    ...getMechanicsFieldsPayload(form, MECHANICS_KIND.class),
  };
}

/**
 * Форма архетипа, заполненная записью.
 * @param archetype - архетип из мастерской
 */
export function createArchetypeForm(
  archetype: WorkshopArchetype,
): ArchetypeForm {
  return {
    name: archetype.name,
    englishName: archetype.englishName,
    genitiveName: archetype.genitiveName,
    level: archetype.level,
    spellLevelType: archetype.spellLevelType,
    page: archetype.page,
    description: [...archetype.description],
    traits: copyTraits(archetype.traits),
    tableColumns: copyColumns(archetype.tableColumns),
    ...copyMechanicsFields(archetype),
  };
}

/**
 * Тело запроса сохранения архетипа. Тип заклинателя и особенности форма
 * не меняет: они уходят такими, какими пришли, иначе бэкенд их сотрёт.
 * @param form - проверенная форма
 * @param archetype - архетип из мастерской
 */
export function getArchetypePayload(
  form: ArchetypeForm,
  archetype: WorkshopArchetype,
): Record<string, unknown> {
  return {
    ...form,
    spellcasterType: archetype.spellcasterType,
    optionType: archetype.optionType,
    genitiveName: toOptionalText(form.genitiveName),
    page: toOptionalNumber(form.page),
    traits: getTraitsPayload(form.traits),
    tableColumns: getColumnsPayload(form.tableColumns),
    ...getMechanicsFieldsPayload(form, MECHANICS_KIND.class),
  };
}

/**
 * Адрес правки архетипа: `/workshop/classes/fighter/champion/edit`.
 * @param classSlug - сегмент адреса класса
 * @param archetypeSlug - сегмент адреса архетипа
 */
export function getArchetypeEditRoute(
  classSlug: string,
  archetypeSlug: string,
): string {
  return `${WORKSHOP_ROUTE}/${CLASSES_WORKSHOP_KEY}/${classSlug}/${archetypeSlug}${WORKSHOP_EDIT_SUFFIX}`;
}

/**
 * Страница архетипа в справочнике: туда ведёт отмена правки.
 * @param classSlug - сегмент адреса класса
 * @param archetypeSlug - сегмент адреса архетипа
 */
export function getArchetypeReferencePath(
  classSlug: string,
  archetypeSlug: string,
): string {
  return `${CLASSES_REFERENCE_PATH}/${classSlug}/${archetypeSlug}`;
}

/**
 * Адрес архетипа в карточке класса: по нему карточка понимает, что открыт
 * архетип, а не сам класс.
 * @param entry - карточка архетипа из предпросмотра
 * @param englishName - английское название архетипа из формы
 */
export function getArchetypePreviewPath(
  entry: ClassDetail,
  englishName: string,
): string {
  const name = englishName.trim();

  return (
    entry.archetypes?.find((link) => link.name.eng === name)?.url ?? entry.url
  );
}
