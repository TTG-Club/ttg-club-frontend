import type { ClassStartingEquipmentLine } from '~character/model';

import type { WorkshopMechanicsFields } from '../mechanics';

/** Умение класса или архетипа. */
/**
 * Уровень роста умения: на нём умение повторяется или усиливается
 * («Увеличение характеристик» на 8, 12, 16, 19 уровнях).
 */
export interface ClassTraitScaling {
  level: number;
  /** Своё название на этом уровне; пусто — как у умения. */
  name: string;
  /** Подпись в таблице после названия: «(2)». */
  additional: string;
  /** Что меняется на этом уровне; пусто — описание у самого умения. */
  description: Array<string>;
  /** Не показывать строку в таблице подкласса: только у умений класса. */
  hideInSubclasses: boolean;
}

/** Вариант умения: воззвание, манёвр, боевой стиль. */
export interface ClassTraitOption extends WorkshopMechanicsFields {
  name: string;
  /** По нему строится адрес в разделе «Особенности классов». */
  englishName: string;
  altName: string;
  /** С какого уровня класса доступен; null — с уровня умения. */
  level: number | null;
  prerequisite: string;
  /** Короткая подпись в списке вариантов. */
  additional: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
  repeatable: boolean;
  /** Не показывать на странице подкласса: только у умений класса. */
  hideInSubclasses: boolean;
  /** Аббревиатура книги-источника; пусто — книга класса. */
  source: string;
  page: number | null;
}

/** Ступень роста количества выбираемых вариантов. */
export interface ClassTraitOptionsStep {
  level: number;
  /** Сколько вариантов выбрано всего к уровню. */
  count: number;
}

/** Выбор из вариантов для листа персонажа. */
export interface ClassTraitOptionsChoice {
  label: string;
  /** Сколько выбрать на уровне умения. */
  count: number;
  scaling: Array<ClassTraitOptionsStep>;
}

/** Список вариантов умения. */
export interface ClassTraitOptionList {
  /** Тип списка (код); пусто — раздел «Особенности классов» не обновляется. */
  type: string;
  /** Название списка: «Воззвания». */
  name: string;
  options: Array<ClassTraitOption>;
  /** Выбор для листа; null — варианты только справка. */
  choice: ClassTraitOptionsChoice | null;
}

export interface ClassTrait extends WorkshopMechanicsFields {
  id?: number;
  name: string;
  suffix: string;
  level: number;
  /** Блоки разметки core-api. */
  description: Array<string>;
  /** Опциональное умение: только у классов. */
  optional: boolean;
  child: string;
  /** Рост по уровням. */
  scaling: Array<ClassTraitScaling>;
  /** Списки вариантов: у «Псионики» — таланты и дисциплины. */
  optionLists: Array<ClassTraitOptionList>;
}

/** Колонка таблицы прогрессии: значения по двадцати уровням. */
export interface ClassTableColumn {
  id?: number;
  name: string;
  prefix: string;
  suffix: string;
  levels: Array<number | null>;
}

/** Класс из справочника, как его открывает редактор. */
export interface WorkshopClass extends WorkshopMechanicsFields {
  id: number;
  name: string;
  englishName: string;
  accusativeName: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
  diceHp: number;
  /** Блоки разметки core-api. */
  armor: Array<string>;
  /** Блоки разметки core-api. */
  weapon: Array<string>;
  /** Блоки разметки core-api. */
  tools: Array<string>;
  savingThrows: string;
  archetypeName: string;
  /** Блоки разметки core-api. */
  equipment: Array<string>;
  /** Стартовое снаряжение данными; пусто — не заполнено. */
  startingEquipment: Array<ClassStartingEquipmentLine>;
  /** Код характеристики заклинаний; пусто, если её нет. */
  spellAbility: string;
  spellcasterType: string;
  primaryAbilities: Array<string>;
  enabledArhitypeLevel: number;
  skillAvailableCount: number;
  availableSkills: Array<string>;
  /** Код особенностей класса; пусто, если их нет. */
  optionType: string;
  /** Код отдыха, после которого восстанавливаются ячейки. */
  slotsReset: string;
  sidekick: boolean;
  icon: string;
  page: number | null;
  classTraits: Array<ClassTrait>;
  tableColumns: Array<ClassTableColumn>;
  /** Аббревиатура книги-источника. */
  source?: string;
}

/** Архетип класса, как его отдаёт мастерская. */
export interface WorkshopArchetype extends WorkshopMechanicsFields {
  id: number;
  name: string;
  englishName: string;
  genitiveName: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
  level: number;
  /** Тип заклинателя архетипа: форма его не меняет, но отправляет. */
  spellcasterType?: string;
  /** Особенности архетипа: форма их не меняет, но отправляет. */
  optionType?: string;
  spellLevelType: string;
  page: number | null;
  traits: Array<ClassTrait>;
  tableColumns: Array<ClassTableColumn>;
}
