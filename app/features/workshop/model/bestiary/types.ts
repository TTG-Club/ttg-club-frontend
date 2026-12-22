import type { CreatureForm } from './schemas';

/** Существо из бестиария, как его открывает редактор: поля уже в кодах бэкенда. */
export interface WorkshopCreature extends CreatureForm {
  id: number;
  /** Аббревиатура книги-источника. */
  source?: string;
}

/** Спасбросок или навык с бонусом. */
export interface CreatureBonus {
  /** Код характеристики или навыка. */
  key: string;
  value: number;
  additional: string;
}

/** Особенность или действие существа. */
export interface CreatureBlock {
  name: string;
  englishName: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
  /** Сколько существ делят это действие: правка заденет их всех. */
  sharedUsageCount?: number;
}

/** Описание тега (группы существ): общее для всех существ с этим тегом. */
export interface CreatureTagDescription {
  name: string;
  /** Описание в HTML: у тегов оно ещё не переведено на разметку. */
  description: string;
  /** Описание из базы: на сервер уходят только изменённые. */
  savedDescription: string;
}

/** Легендарное действие: у них нет английского названия. */
export interface CreatureLegendaryAction {
  name: string;
  /** Блоки разметки core-api. */
  description: Array<string>;
}

/** Ключи списков особенностей и действий в форме существа. */
export type CreatureBlockField =
  'feats' | 'actions' | 'bonusActions' | 'reactions' | 'mysticalActions';

/** Поле характеристики в форме: как в ответе бэкенда. */
export type CreatureAbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wiz' | 'cha';
