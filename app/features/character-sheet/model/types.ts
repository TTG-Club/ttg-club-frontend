import type { z } from 'zod';

import type { ActiveEffect } from '~active-effects/model';
import type { StartingEquipmentCategory } from '~character/model';
import type { ContentDescription, DetailType } from '~content/model';

import type {
  ABILITY_IMPROVEMENT_MODES,
  ABILITY_KEYS,
  CHOICE_KINDS,
  CROP_CORNER_EDGES,
  CROP_DIRECTION_OFFSETS,
  CURRENCY_KEYS,
  EXTRA_SPEED_KEYS,
  FEATURE_ORIGINS,
  HIT_POINTS_GAIN_MODES,
  ITEM_KINDS,
  OWN_SENSE_KEYS,
  PREPARED_KINDS,
  RESOURCE_MAX_SOURCES,
  SHEET_MAIN_TAB,
  SHEET_SAVE_STATUS_TEXT,
  SHEET_SIZE_KEYS,
  SHEET_TABS,
  SKILL_KEYS,
  SPEED_UNITS,
} from './constants';
import type { CatalogMechanics, EntityRef } from './mechanics';
import type {
  AbilityScores,
  ProficiencyGrant,
  SheetDocument,
  SheetSource,
  SkillProficiencies,
  SkillProficiency,
} from './schema';
import type { CustomBonusContext } from './skills';

export type AbilityKey = (typeof ABILITY_KEYS)[number];

export type SkillKey = (typeof SKILL_KEYS)[number];

export type SheetSize = (typeof SHEET_SIZE_KEYS)[number];

export type OwnSenseKey = (typeof OWN_SENSE_KEYS)[number];

export type CurrencyKey = (typeof CURRENCY_KEYS)[number];

export type SheetTab =
  (typeof SHEET_TABS)[number]['value'] | (typeof SHEET_MAIN_TAB)['value'];

/** Состояние автосохранения листа. */
export type SheetSaveStatus = keyof typeof SHEET_SAVE_STATUS_TEXT;

/** Лист в том виде, в каком его сохраняют: имя персонажа и документ. */
export interface SheetSnapshot {
  name: string;
  data: SheetDocument;
}

/** Лист на сервере: снимок и версия, с которой его можно править. */
export interface SheetServerState {
  snapshot: SheetSnapshot;
  version: number;
}

/** Пометка карточки листа в списке. */
export interface SheetCardBadge {
  key: string;
  /** Подпись; без неё пометка — одна иконка с подсказкой. */
  label?: string;
  icon?: string;
  /** Подсказка при наведении; у пометки без подписи — обязательна по смыслу. */
  tooltip?: string;
  color: 'primary' | 'neutral' | 'warning';
}

/** Состояние загрузки листа. */
export type SheetLoadStatus =
  'idle' | 'pending' | 'ready' | 'notFound' | 'error';

/** Строка навыка в листе. */
export interface SkillRow {
  key: SkillKey;
  name: string;
  abilityShort: string;
  proficiency: SkillProficiency;
  bonus: number;
}

/** Атака оружием, посчитанная по листу. */
export interface WeaponAttack {
  id: string;
  name: string;
  url: string | null;
  attackBonus: number;
  /** Урон с модификатором: «1к8 + 3»; у двуручного хвата — по второй кости. */
  damage: string;
  /** Кость урона без модификатора: «1к8»; у двуручного хвата — вторая. */
  damageDice: string;
  damageType: string;
  /** Дополнительный урон магического оружия: «1к6». */
  extraDamage: string;
  extraDamageType: string;
  /** Характеристика, чей модификатор входит в атаку и урон. */
  ability: AbilityKey;
  /** Части бонуса атаки для разбора. */
  abilityModifier: number;
  proficiency: number;
  magicBonus: number;
  /** Плоская прибавка эффектов к урону (ярость). */
  effectDamageBonus: number;
}

/** Кости хитов одного размера. */
export interface HitDiceTotal {
  die: number;
  total: number;
  used: number;
}

/** Ступень нагрузки варианта «Нагрузка»; без варианта — всегда `none`. */
export type EncumbranceLevel = 'none' | 'encumbered' | 'heavy';

/** Разбор грузоподъёмности. */
export interface CarryingBreakdown {
  strength: number;
  /** Множитель размера. */
  multiplier: number;
  /** Сила × 15 × размер. */
  base: number;
  bonus: number;
  custom: number | null;
  value: number;
  /** Пороги варианта «Нагрузка», фунты. */
  encumberedAt: number;
  heavyAt: number;
}

/** Разбор предела настройки. */
export interface AttunementBreakdown {
  base: number;
  bonus: number;
  custom: number | null;
  value: number;
}

/** Путь к следующему уровню по опыту. */
export interface ExperienceProgress {
  /** Опыт следующего уровня; null — уровень последний. */
  to: number | null;
  /** Пройденная доля пути, %. */
  percent: number;
  /** Сколько опыта осталось набрать. */
  remaining: number;
}

/** Ввод хитов: точное значение или сдвиг от текущих. */
export type HitPointsInput =
  { kind: 'set'; value: number } | { kind: 'delta'; value: number };

/** Бросок одной кости хитов на коротком отдыхе. */
export interface HitDieRoll {
  id: string;
  die: number;
  /** Выпало на кости. */
  rolled: number;
  /** Модификатор Телосложения. */
  modifier: number;
  /** Восстановлено хитов: не меньше нуля. */
  restored: number;
}

/** Ячейки магии договора: сколько и какого круга. */
export interface PactMagic {
  slots: number;
  level: number;
}

/**
 * Заклинательные данные класса на его уровне. `maxSlotLevel` — наибольший
 * круг ячеек класса на 20 уровне: по нему класс вносит свою долю в уровень
 * заклинателя мультикласса.
 */
export interface ClassProgression {
  classId: string;
  level: number;
  spellSlots: number[];
  maxSlotLevel: number;
  pact: PactMagic | null;
}

/** Значение колонки таблицы класса на уровне персонажа. */
export interface ClassTableValue {
  name: string;
  value: string;
}

/** Умение класса или подкласса, полученное к текущему уровню. */
export interface ClassFeatureEntry {
  id: string;
  name: string;
  level: number;
  className: string;
  isArchetype: boolean;
  description: ContentDescription | null;
}

/** Запись справочника в поиске: название, адрес и подпись. */
export interface CatalogOption {
  name: string;
  url: string;
  caption: string;
  /** Адрес родителя вложенной записи: класс подкласса, раса разновидности. */
  parentUrl?: string;
}

/** Строка окна добавления предметов из справочника. */
export interface CatalogRow {
  url: string;
  name: string;
  nameEng: string;
  /** Группа списка: тип оружия, редкость. */
  group: string;
  groupOrder: number;
  /** Урон, КД или настройка. */
  caption: string;
  price: string;
  source: string;
}

/** Раздел справочника для поиска: ручка списка, схема записи и подпись. */
export interface CatalogSearchSource<Schema extends z.ZodType = z.ZodType> {
  listUrl: string;
  schema: Schema;
  /** Записи для списка: у расы — она сама и её разновидности. */
  toOptions: (entry: z.infer<Schema>) => Array<CatalogOption>;
  /** Фильтр запроса раздела, например уровни заклинаний. */
  filter?: Record<string, Array<string | number>>;
}

/* --- Механика ----------------------------------------------------------- */

export type ChoiceKind = (typeof CHOICE_KINDS)[number];

export type HitPointsGainMode = (typeof HIT_POINTS_GAIN_MODES)[number];

export type AbilityImprovementMode = (typeof ABILITY_IMPROVEMENT_MODES)[number];

export type ExtraSpeedKey = (typeof EXTRA_SPEED_KEYS)[number];

export type SpeedKey = 'walk' | ExtraSpeedKey;

export type SpeedUnit = (typeof SPEED_UNITS)[number];

export type ItemKind = (typeof ITEM_KINDS)[number];

export type ResourceMaxSource = (typeof RESOURCE_MAX_SOURCES)[number];

/** Владения, выданные одним источником, — без пометки источника. */
export type GrantedProficiencies = Omit<ProficiencyGrant, 'sourceId'>;

/** Вариант выбора из записи справочника: значение и подпись. */
export interface ChoiceListedOption {
  value: string;
  label: string;
  /** Вариант берут несколько раз: каждая копия занимает своё место. */
  repeatable?: boolean;
}

/** Ограничение пула заклинаний выбора. */
export interface SpellChoiceFilter {
  /** Точный круг; 0 — заговор, null — не задан. */
  level: number | null;
  /** Наибольший круг; null — не задан. */
  maxLevel: number | null;
  /** Коды школ магии (`DIVINATION`); пусто — любая. */
  schools: Array<string>;
  /** Классы, из списков которых идёт выбор. */
  classes: Array<EntityRef>;
  /** Ключ выбора, ответ на который называет класс списка. */
  classesFromChoiceKey: string | null;
}

/**
 * Выбор источника, приведённый к виду листа: что выбирают, сколько и из
 * чего. Количество уже посчитано на уровень источника.
 */
export interface SheetChoice {
  /** Ключ выбора внутри источника: по нему лежат ответы. */
  key: string;
  /** Основной вид выбора. */
  kind: ChoiceKind;
  /** Все виды: у «навык или инструмент» их несколько, основной — первый. */
  kinds: ReadonlyArray<ChoiceKind>;
  label: string;
  count: number;
  /** Перечисленные варианты; пусто — все значения своего вида. */
  options: Array<ChoiceListedOption>;
  /** Уровень, с которого выбор открывается; null — сразу. */
  requiredLevel: number | null;
  /** Только то, чем персонаж ещё не владеет. */
  onlyIfNotProficient: boolean;
  /** Только то, чем персонаж уже владеет. */
  onlyIfProficient: boolean;
  /** Уже имеющееся владение выбор превращает в компетентность. */
  expertiseIfProficient: boolean;
  /** Выбор даёт компетентность, а не только владение. */
  grantsExpertise: boolean;
  spellFilter: SpellChoiceFilter | null;
  /** Выбранные заклинания всегда подготовлены. */
  alwaysPrepared: boolean;
  /** Повышение характеристик: прибавка и предел. */
  abilityBonus: { bonus: number; upto: number } | null;
}

/** Вариант выбора, готовый к показу: с пометкой того, что уже есть. */
export interface SheetChoiceOption {
  value: string;
  label: string;
  /** Пометка: «владеет», «знает». */
  hint?: string;
  /** Подстрочник: круг заклинания, источник. */
  caption?: string;
  /** Взять нельзя: уже есть или не подходит. */
  disabled?: boolean;
  /** Вариант берут несколько раз: каждая копия занимает своё место. */
  repeatable?: boolean;
  /** Группа списка окна выбора: характеристика навыка, круг заклинания. */
  group?: string;
  /** Карточка справочника с описанием варианта. */
  detail?: { type: DetailType; path: string };
}

/** Заклинание листа как вариант выбора. */
export interface KnownSpell {
  url: string;
  name: string;
  level: number;
}

/** Что нужно знать о персонаже, чтобы пометить варианты выбора. */
export interface ChoiceContext {
  /** Навыки и их владение без учёта самого источника. */
  skills: SkillProficiencies;
  savingThrows: ReadonlyArray<AbilityKey>;
  languages: ReadonlyArray<string>;
  /** Инструменты, выданные другими источниками. */
  tools: ReadonlyArray<string>;
  /** Инструменты, вписанные игроком: владение есть, но взять его можно. */
  ownTools: ReadonlyArray<string>;
  /** Инструменты с компетентностью; «*» — все. */
  toolExpertise: ReadonlyArray<string>;
  spellNames: ReadonlyArray<string>;
  /** Заклинания листа со ссылкой: из них выбирают «из своей книги». */
  knownSpells: ReadonlyArray<KnownSpell>;
  /** Ответы соседних выборов источника: взятое ими не предлагается. */
  takenValues: ReadonlyArray<string>;
}

/** Невыполненный выбор источника: для пометки «нужно выбрать». */
export interface PendingChoice {
  source: SheetSource;
  choice: SheetChoice;
  missing: number;
}

/** Значения листа, по которым считаются формулы максимума и эффектов. */
export interface FormulaContext {
  proficiencyBonus: number;
  level: number;
  abilityModifiers: Readonly<Record<AbilityKey, number>>;
  /** Уровни классов листа по идентификатору класса. */
  classLevels: Readonly<Record<string, number>>;
  /** Скорости листа для `@speed.walk`; неизвестная делает формулу непонятной. */
  speeds?: Readonly<Partial<Record<SpeedKey, number>>>;
}

/** Прибавка эффектов к урону: плоский бонус и дополнительный урон. */
export interface EffectDamage {
  bonus: number;
  /** Дополнительные кости и урон с типом: «1к6+2»; '' — нет. */
  extra: string;
  /** Типы дополнительного урона подписью; '' — тип не назван. */
  extraType: string;
}

/** Прибавки эффектов к броскам одним оружием. */
export interface WeaponEffects {
  attack: number;
  damage: EffectDamage;
}

/** Состояние доспеха: категория надетой брони и наличие щита. */
export interface SheetArmorState {
  category: 'light' | 'medium' | 'heavy' | undefined;
  hasShield: boolean;
}

/** Носитель эффектов: свои, умения, снаряжение, истощение. */
export interface EffectCarrier {
  kind: 'own' | 'source' | 'item' | 'exhaustion';
  name: string;
  effects: ReadonlyArray<ActiveEffect>;
  /** Класс, по уровню которого считается `@classLevel`; null — общий уровень. */
  classId: string | null;
}

/** Защиты персонажа подписями. */
export interface SheetDefences {
  resistances: Array<string>;
  immunities: Array<string>;
  vulnerabilities: Array<string>;
  conditionImmunities: Array<string>;
}

/** Чувство персонажа с дальностью. */
export interface SheetSense {
  key: string;
  label: string;
  range: number;
}

/** КД по слагаемым: для окна класса доспеха. */
export interface ArmorClassBreakdown {
  value: number;
  /** Основа задана игроком, а не доспехом. */
  isCustom: boolean;
  /** Подпись основы: доспех, «Без доспеха», эффект-замена или своё значение. */
  bodyLabel: string;
  /** Основа вместе с Ловкостью по правилу доспеха. */
  bodyValue: number;
  /** Ловкость в основе; null — не идёт или основу задал эффект. */
  dexterity: { value: number; isCapped: boolean } | null;
  shield: number;
  ownBonus: number;
  /** Модификаторы источников механики (умения, черты, раса). */
  featureBonus: number;
  /** Всё, что добавили эффекты поверх известных слагаемых. */
  effectBonus: number;
  /** Характеристики, которые идут в КД целиком. */
  extraAbilities: Array<{ ability: AbilityKey; modifier: number }>;
  /** Эффект, задавший КД; null — посчитан по слагаемым. */
  source: string | null;
}

/** Итоги листа с учётом механики, эффектов и истощения. */
export interface SheetStats {
  level: number;
  /** Переносимый вес с монетами, фунты. */
  carriedWeight: number;
  carrying: CarryingBreakdown;
  encumbrance: EncumbranceLevel;
  /** Доспеху не хватает Силы: скорость −10 фт. */
  isArmorTooHeavy: boolean;
  /**
   * Надетые доспехи и щиты без владения (идентификаторы предметов): помеха
   * к броскам Силы и Ловкости, колдовать нельзя.
   */
  unproficientArmor: Array<string>;
  attunement: AttunementBreakdown;
  proficiencyBonus: number;
  /** Характеристики с прибавками эффектов. */
  abilities: AbilityScores;
  /** Модификаторы, мастерство и уровни для своих бонусов листа. */
  bonusContext: CustomBonusContext;
  armorClass: number;
  /** Название эффекта, задавшего КД тела («Защита без доспехов»). */
  armorClassSource: string | null;
  armorClassBreakdown: ArmorClassBreakdown;
  initiative: number;
  savingThrows: Record<AbilityKey, { bonus: number; isAutoFail: boolean }>;
  skills: Record<SkillKey, number>;
  /** Итоги своих навыков по их идентификатору. */
  customSkills: Record<string, number>;
  passivePerception: number;
  speeds: Record<SpeedKey, number>;
  senses: Array<SheetSense>;
  telepathy: number;
  defences: SheetDefences;
  hitPointsMax: number;
  spellSaveDc: number | null;
  spellAttack: number | null;
  /** Сл и атака заклинаний от каждой характеристики (мультикласс, черты). */
  spellcastingByAbility: Record<AbilityKey, { saveDc: number; attack: number }>;
  /** Прибавки эффектов к атаке и урону по идентификатору оружия. */
  weaponEffects: Readonly<Record<string, WeaponEffects>>;
  /** Прибавка эффектов к урону заклинаний. */
  spellDamage: EffectDamage;
  flags: ReadonlySet<string>;
}

/** Вид броска для подбора преимущества и помехи. */
export interface SheetRollContext {
  kind: 'abilityCheck' | 'skill' | 'savingThrow' | 'attack' | 'initiative';
  /** Ключ характеристики в словаре эффектов (`strength`). */
  ability?: string;
  /** Ключ навыка в словаре эффектов (`stealth`). */
  skill?: string;
  attackType?: 'melee' | 'ranged' | 'spell';
  /** Помеха по обстоятельствам предмета: тяжёлое оружие у Маленького. */
  isHindered?: boolean;
}

/** Режим броска по флагам: обычный, с преимуществом или помехой. */
export type SheetRollMode = 'normal' | 'advantage' | 'disadvantage';

/** Группа костей урона в окне броска: «2к6». */
export interface DamageDiceGroup {
  count: number;
  faces: number;
}

/** Разбор броска урона для окна: кости, бонусы и характеристика отдельно. */
export interface DamageRollSource {
  /** Урон без модификатора характеристики и бонуса оружия: «1к8», «3к6+2». */
  notation: string;
  /** Магический бонус оружия; 0 — бонуса нет. */
  weaponBonus: number;
  /** Прибавка эффектов листа; 0 — нет. */
  effectBonus: number;
  /** Характеристика, чей модификатор входит в урон; null — не входит. */
  ability: AbilityKey | null;
  /** Модификатор этой характеристики по правилам; 0 — не входит. */
  abilityModifier: number;
  /** Тип урона для подписи под формулой; '' — тип не указан. */
  typeLabel: string;
}

/** Класс листа для предела подготовленных заклинаний. */
export interface PreparedLimitClass {
  /** Класс листа. */
  classId: string;
  url: string | null;
  level: number;
  /** Значение колонки «Известные заклинания»; null — колонки нет. */
  knownSpells: number | null;
  /** Значение колонки «Известные заговоры»; null — колонки нет. */
  knownCantrips: number | null;
}

/** Вид источника особенности. */
export type FeatureOrigin = (typeof FEATURE_ORIGINS)[number];

/** Вид счёта заклинаний: круги 1+ или заговоры. */
export type PreparedKind = (typeof PREPARED_KINDS)[number];

/** Разбор предела подготовленных заклинаний или заговоров. */
export interface PreparedBreakdown {
  kind: PreparedKind;
  /** Предел по таблицам классов; null — классы его не задают. */
  classValue: number | null;
  /** Своё число игрока; null — считать по классу. */
  custom: number | null;
  bonus: number;
  /** Итоговый предел; null — предела нет. */
  value: number | null;
  /** Сколько заклинаний в счёте сейчас. */
  count: number;
  /** Предел считается по известным заклинаниям, а не по подготовке. */
  isKnown: boolean;
}

/** Происхождение заклинания на листе. */
export type SpellOrigin = 'book' | 'class' | 'innate';

/** Заклинательство одного класса: своя характеристика — свои Сл и атака. */
export interface SpellcastingRow {
  /** Класс листа; null — общая строка персонажа без класса-заклинателя. */
  classId: string | null;
  className: string;
  ability: AbilityKey | null;
  /** Характеристика по справочнику класса. */
  autoAbility: AbilityKey | null;
  /** Характеристика задана игроком. */
  isCustom: boolean;
  saveDc: number | null;
  attack: number | null;
}

/** Плитка броска урона или лечения заклинания. */
export interface SpellDamageTile {
  key: string;
  /** Формула для бросателя: «8к6+3». */
  formula: string;
  typeLabel: string;
  conditionLabel: string;
  isHealing: boolean;
}

/** Ячейка, которой сотворяют заклинание. */
export interface SpellSlotOption {
  value: string;
  kind: 'slot' | 'pact';
  level: number;
  left: number;
  label: string;
}

/**
 * Время накладывания заклинания в разрезе боевого хода: действие, бонусное
 * действие, реакция либо дольше хода (минуты, часы, особое).
 */
export type SpellCastingKind = 'action' | 'bonus' | 'reaction' | 'long';

/** Оформление времени накладывания в чипе отбора. */
export interface SpellCastingKindMeta {
  label: string;
  icon: string;
  /** Цвет значка: у каждого времени свой. */
  iconClass: string;
}

/** Слово, по которому время накладывания узнаётся в тексте. */
export interface SpellCastingTextPattern {
  kind: SpellCastingKind;
  pattern: RegExp;
}

/** Отбор списка заклинаний. */
export interface SpellTabFilter {
  preparedOnly: boolean;
  /** Отмеченные круги; пусто — круги не сужаются. */
  levels: ReadonlyArray<number>;
  /** Отмеченное время накладывания; пусто — по нему список не сужается. */
  castingKinds: ReadonlyArray<SpellCastingKind>;
}

/** Умение уровня класса для мастера повышения. */
export interface LevelUpFeature {
  id: string;
  name: string;
  level: number;
  isArchetype: boolean;
  isAbilityImprovement: boolean;
  mechanics: CatalogMechanics;
  activeEffects: Array<ActiveEffect>;
}

/** Экран мастера уровней: сам уровень или его повышение характеристик. */
export interface LevelUpView {
  kind: 'level' | 'improvement';
  /** Номер шага мастера. */
  stepIndex: number;
  title: string;
  subtitle: string;
  /** Сколько выборов ещё не сделано. */
  pending: number;
}

/** Пункт рельсы мастера уровней. */
export interface LevelUpRailItem {
  /** Номер экрана; 0 — «Уровень и опыт». */
  value: number;
  title: string;
  subtitle: string;
  pending: number;
  state: 'done' | 'current' | 'upcoming';
  isNested: boolean;
  isReachable: boolean;
}

/** Свой класс из окна «Свой класс». */
export interface CustomClassPayload {
  name: string;
  /** Название подкласса; пусто — без подкласса. */
  subclassName: string;
  hitDie: number;
  /** Спасброски первого класса; у класса, взятого не первым, не выдаются. */
  savingThrows: Array<AbilityKey>;
  skills: Array<SkillKey>;
  spellcastingAbility: AbilityKey | null;
  features: Array<{ name: string; description: string }>;
}

/** Группа справочника в окне владений: заголовок и записи-чекбоксы. */
export interface ProficiencyCatalogGroup {
  title: string;
  items: ReadonlyArray<string>;
}

/** Квадратная область выбора портрета в пикселях исходного изображения. */
export interface CropArea {
  /** Отступ от левого края изображения. */
  x: number;
  /** Отступ от верхнего края изображения. */
  y: number;
  /** Сторона квадрата. */
  size: number;
}

/** Размеры изображения в пикселях. */
export interface ImageSize {
  width: number;
  height: number;
}

/** Угол области, за который её тянут при изменении размера. */
export type CropCorner = keyof typeof CROP_CORNER_EDGES;

/** Направление сдвига области стрелками. */
export type CropDirection = keyof typeof CROP_DIRECTION_OFFSETS;

/** Предмет стартового снаряжения: запись справочника или свой. */
export interface StartingEquipmentItem {
  name: string;
  /** Адрес записи справочника; null — свой предмет. */
  url: string | null;
  /** Раздел справочника для загрузки свойств. */
  kind: 'weapon' | 'armor' | 'item';
  quantity: number;
  /**
   * Выбор из категории («любое воинское оружие»): игрок выбирает предмет
   * справочника, без выбора добавляется свой предмет с названием категории.
   */
  category?: StartingEquipmentCategory;
  /** Уточнение позиции: попадает в заметки предмета. */
  description?: string;
}

/** Вариант строки стартового снаряжения. */
export interface StartingEquipmentOption {
  /** Текст варианта как в справочнике. */
  label: string;
  items: Array<StartingEquipmentItem>;
  /** Монеты варианта, зм: добавляются к деньгам листа. */
  coins?: number;
}

/** Строка стартового снаряжения: выбор из вариантов (или один набор). */
export interface StartingEquipmentLine {
  options: Array<StartingEquipmentOption>;
}
