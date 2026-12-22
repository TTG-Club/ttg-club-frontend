import type { SpellDamageData } from '~character/model';

/** Заклинание из справочника, как его открывает редактор. */
export interface WorkshopSpell {
  id: number;
  name: string;
  englishName: string;
  level: number;
  /** Название школы из карточки: «воплощение». */
  school: string;
  additionalType: string;
  ritual: boolean;
  concentration: boolean;
  verbal: boolean;
  somatic: boolean;
  /** Описание материального компонента; пусто, если его нет. */
  material: string;
  time: string;
  range: string;
  duration: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
  upper: Array<string>;
  /** Аббревиатура книги-источника. */
  source?: string;
  /** Урон для листа персонажа; null — не заполнен. */
  damage: SpellDamageData | null;
  /**
   * Типы урона для фильтра списка; null — сервер их не прислал, и
   * редактор их не меняет.
   */
  damageType: Array<string> | null;
}

/** Время накладывания, разобранное из карточки. */
export interface SpellTime {
  number: number;
  unit: string;
  condition: string;
}

/** Заклинание в таблице заклинаний подкласса. */
export interface SpellSubclassLink {
  archetypeId: number;
  /** Уровень класса или заклинания — смотря по таблице подкласса. */
  level: number;
}

/** Классы, подклассы и расы, у которых есть заклинание. */
export interface SpellLinks {
  classIds: Array<number>;
  subclasses: Array<SpellSubclassLink>;
  raceIds: Array<number>;
}

/** Класс для выбора в редакторе заклинания. */
export interface SpellClassOption {
  id: number;
  name: string;
  /** Английское название; пусто, если его нет. */
  englishName: string;
  source?: string;
}

/** Подкласс для выбора в редакторе заклинания. */
export interface SpellSubclassOption {
  id: number;
  name: string;
  /** Английское название; пусто, если его нет. */
  englishName: string;
  classId: number;
  className: string;
  /** Чем считаются уровни в таблице заклинаний подкласса. */
  spellLevelType: string;
  source?: string;
}

/** Раса или разновидность для выбора в редакторе заклинания. */
export interface SpellRaceOption {
  id: number;
  name: string;
  /** Английское название; пусто, если его нет. */
  englishName: string;
  /** Основная раса у разновидности. */
  parentName?: string;
  source?: string;
}

/** Всё, к чему можно привязать заклинание. */
export interface SpellLinkOptions {
  classes: Array<SpellClassOption>;
  subclasses: Array<SpellSubclassOption>;
  races: Array<SpellRaceOption>;
}
