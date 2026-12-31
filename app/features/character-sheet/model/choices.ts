import type {
  CatalogMechanics,
  MechanicsAbilityBonus,
  MechanicsAbilityBonusVariant,
  MechanicsChoice,
} from './mechanics';
import type { AbilityBonuses, SheetDocument, SheetSource } from './schema';
import type {
  AbilityKey,
  ChoiceContext,
  ChoiceKind,
  ChoiceListedOption,
  GrantedProficiencies,
  PendingChoice,
  SheetChoice,
  SheetChoiceOption,
  SkillKey,
} from './types';

import { uniq, uniqBy } from 'es-toolkit';

import {
  ABILITY_BONUS_CHOICE_PREFIX,
  ABILITY_IMPROVEMENT_LIMIT,
  ABILITY_KEYS,
  ABILITY_LABELS,
  ABILITY_SCORE,
  ABILITY_VARIANT_SEPARATOR,
  ARMOR_PROFICIENCY_LABELS,
  CHOICE_GRANT_EXPERTISE,
  CHOICE_HINTS,
  CHOICE_KIND_BY_API_TYPE,
  CHOICE_KIND_LABELS,
  CHOICE_TEXT,
  DAMAGE_TYPE_CHOICE_KEYS,
  DAMAGE_TYPE_INFO,
  LANGUAGE_CHOICE_KEYS,
  LANGUAGE_LABELS,
  MIXED_CHOICE_KINDS,
  RACE_ABILITY_VARIANT_CHOICE_KEY,
  RACE_ABILITY_VARIANT_ITEM_PREFIX,
  RACE_ABILITY_VARIANT_TEXT,
  RACE_ABILITY_VARIANT_VALUE_PREFIX,
  SKILL_INFO,
  SKILL_KEYS,
} from './constants';
import {
  createEmptyGrantedProficiencies,
  getGrantedProficiencyLists,
  getLanguageLabel,
  getMechanicsProficiencies,
  mergeGrantedProficiencies,
  toArmorGroupNames,
} from './grants';
import { includesTool, normalizeProficiencyName } from './proficiencies';
import {
  getCharacterLevel,
  getProficiencyBonus,
  isSkillProficient,
  toAbilityKey,
  toSkillKey,
} from './utils';

/*
 * Единая система выборов. Выбор приходит из механики записи справочника
 * (`mechanics.choices`) или из её повышения характеристик
 * (`mechanics.abilityBonuses`), приводится к виду листа, ответы игрока
 * хранятся в источнике по ключу выбора, а из ответов собираются выдачи
 * владений и прибавки к характеристикам.
 */

/** Вид выбора по типу бэкенда; незнакомый тип — null. */
const CHOICE_KIND_ENTRIES: ReadonlyArray<[string, ChoiceKind]> = Object.entries(
  CHOICE_KIND_BY_API_TYPE,
);

/** Виды источников, у которых повышения характеристик складываются. */
const SUMMED_ABILITY_BONUS_KINDS: ReadonlySet<SheetSource['kind']> = new Set([
  'race',
  'subrace',
  'raceFeature',
]);

/**
 * Вид выбора листа по типу выбора бэкенда.
 * @param type - тип выбора (ChoiceType)
 */
export function toChoiceKind(
  type: string | null | undefined,
): ChoiceKind | null {
  return CHOICE_KIND_ENTRIES.find(([apiType]) => apiType === type)?.[1] ?? null;
}

/**
 * Заклинание ли вид выбора: заговор или заклинание круга.
 * @param kind - вид выбора
 */
export function isSpellKind(kind: ChoiceKind): boolean {
  return kind === 'spell' || kind === 'cantrip';
}

/**
 * Адрес ли значение варианта: у вариантов, описанных только в тексте умения
 * (тотемное животное, вид местности), карточки справочника нет.
 * @param value - значение варианта
 */
export function isCatalogUrl(value: string): boolean {
  return value.startsWith('/');
}

/**
 * Значения без указанных: каждое указанное снимает одну копию, а не все сразу.
 * Повторяемый вариант лежит в ответе столько раз, сколько его взяли.
 * @param values - значения ответа, возможно с повторами
 * @param removed - что снять, по одной копии за каждое упоминание
 */
export function withoutValues(
  values: ReadonlyArray<string>,
  removed: ReadonlyArray<string>,
): Array<string> {
  const left = [...removed];

  return values.filter((value) => {
    const index = left.indexOf(value);

    if (index === -1) {
      return true;
    }

    left.splice(index, 1);

    return false;
  });
}

/**
 * Сколько раз значение взято в ответе.
 * @param values - значения ответа
 * @param value - искомое значение
 */
export function countValue(
  values: ReadonlyArray<string>,
  value: string,
): number {
  return values.filter((candidate) => candidate === value).length;
}

/**
 * Сколько значений выбирают на уровне: ступени количества важнее числа,
 * «равно бонусу мастерства» важнее ступеней.
 * @param choice - выбор из механики
 * @param level - уровень, на котором считается количество
 */
export function resolveChoiceCount(
  choice: MechanicsChoice,
  level: number,
): number {
  if (choice.countEqualsProficiencyBonus) {
    return getProficiencyBonus(level);
  }

  const step = (choice.scaling ?? [])
    .filter((scaling) => scaling.level <= level)
    .sort((left, right) => right.level - left.level)[0];

  return Math.max(1, step?.count ?? choice.count ?? 1);
}

/**
 * Подпись варианта по значению и виду выбора.
 * @param kind - вид выбора
 * @param value - значение варианта
 */
export function getChoiceValueLabel(kind: ChoiceKind, value: string): string {
  if (kind === 'skill' || kind === 'expertise') {
    const skill = toSkillKey(value);

    return skill ? SKILL_INFO[skill].names[0] : value;
  }

  if (
    kind === 'savingThrow'
    || kind === 'ability'
    || kind === 'spellcastingAbility'
  ) {
    const ability = toAbilityKey(value);

    return ability ? ABILITY_LABELS[ability].name : value;
  }

  if (kind === 'language') {
    return getLanguageLabel(value);
  }

  if (kind === 'damageType') {
    return DAMAGE_TYPE_INFO[value]?.label ?? value;
  }

  if (kind === 'armor') {
    return ARMOR_PROFICIENCY_LABELS[value] ?? value;
  }

  return value;
}

/** Виды, которые бывают вместе в одном выборе. */
const MIXED_KINDS: ReadonlySet<ChoiceKind> = new Set(MIXED_CHOICE_KINDS);

/** Разделитель вида и значения в ответе смешанного выбора: «tool:Флейта». */
const MIXED_VALUE_SEPARATOR = ':';

/** Значение варианта вместе с видом, к которому оно относится. */
interface ChoiceValue {
  kind: ChoiceKind;
  value: string;
}

/**
 * Узнаёт ли вид значение по своему перечислению; у инструментов и оружия
 * перечисления нет — null.
 * @param kind - вид выбора
 * @param value - значение варианта
 */
function isKnownKindValue(kind: ChoiceKind, value: string): boolean | null {
  switch (kind) {
    case 'skill':
    case 'expertise': {
      return toSkillKey(value) !== null;
    }
    case 'savingThrow': {
      return toAbilityKey(value) !== null;
    }
    case 'language': {
      return value in LANGUAGE_LABELS;
    }
    case 'armor': {
      return value in ARMOR_PROFICIENCY_LABELS;
    }
    default: {
      return null;
    }
  }
}

/**
 * Вид и значение ответа. В смешанном выборе вид назван приставкой
 * («tool:Флейта») либо узнаётся по самому значению: ключ навыка, языка;
 * остальное — инструмент или оружие.
 * @param kinds - виды выбора
 * @param value - значение ответа или варианта
 */
export function resolveChoiceValue(
  kinds: ReadonlyArray<ChoiceKind>,
  value: string,
): ChoiceValue {
  const [mainKind] = kinds;

  if (kinds.length <= 1) {
    return { kind: mainKind ?? 'option', value };
  }

  const named = kinds.find((kind) =>
    value.startsWith(`${kind}${MIXED_VALUE_SEPARATOR}`),
  );

  if (named) {
    return {
      kind: named,
      value: value.slice(named.length + MIXED_VALUE_SEPARATOR.length),
    };
  }

  const kind =
    kinds.find((candidate) => isKnownKindValue(candidate, value))
    ?? kinds.find((candidate) => isKnownKindValue(candidate, value) === null)
    // Язык вне справочника: у прочих перечислений своих названий не бывает
    ?? kinds.find((candidate) => candidate === 'language')
    ?? mainKind;

  return { kind: kind ?? 'option', value };
}

/**
 * Значение варианта из справочника: в смешанном выборе — с приставкой вида,
 * чтобы инструмент не спутать с оружием.
 * @param choice - выбор
 * @param kind - вид варианта
 * @param value - значение варианта
 */
export function toChoiceAnswer(
  choice: SheetChoice,
  kind: ChoiceKind,
  value: string,
): string {
  return choice.kinds.length > 1
    ? `${kind}${MIXED_VALUE_SEPARATOR}${value}`
    : value;
}

/**
 * Берут ли вариант выбора несколько раз.
 * @param choice - выбор
 * @param value - значение варианта
 */
export function isRepeatableValue(choice: SheetChoice, value: string): boolean {
  return choice.options.some(
    (option) => option.value === value && Boolean(option.repeatable),
  );
}

/**
 * Подпись ответа: из вариантов записи, иначе по виду значения.
 * @param choice - выбор
 * @param value - значение ответа
 */
export function getChoiceAnswerLabel(
  choice: SheetChoice,
  value: string,
): string {
  const listed = choice.options.find((option) => option.value === value);

  if (listed) {
    return listed.label;
  }

  const resolved = resolveChoiceValue(choice.kinds, value);

  return getChoiceValueLabel(resolved.kind, resolved.value);
}

/**
 * Виды выбора: основной и, если они сочетаются, остальные.
 * @param raw - выбор из механики
 */
function getChoiceKinds(raw: MechanicsChoice): Array<ChoiceKind> {
  const kinds = uniq(
    [raw.type, ...(raw.types ?? [])].flatMap((type) => {
      const kind = toChoiceKind(type);

      if (!kind) {
        return [];
      }

      return kind === 'skill' && raw.grants === CHOICE_GRANT_EXPERTISE
        ? ['expertise' as const]
        : [kind];
    }),
  );

  const [mainKind] = kinds;

  return mainKind && !MIXED_KINDS.has(mainKind)
    ? [mainKind]
    : kinds.filter((kind) => MIXED_KINDS.has(kind));
}

/**
 * Выбор механики в виде листа; выбор незнакомого вида — null.
 * @param raw - выбор из механики
 * @param level - уровень источника
 */
export function toSheetChoice(
  raw: MechanicsChoice,
  level: number,
): SheetChoice | null {
  const kinds = getChoiceKinds(raw);
  const [kind] = kinds;

  if (!kind || !raw.key) {
    return null;
  }

  const filter = raw.spellFilter;

  return {
    key: raw.key,
    kind,
    kinds,
    label:
      raw.label || kinds.map((item) => CHOICE_KIND_LABELS[item]).join(' / '),
    count: resolveChoiceCount(raw, level),
    // Вариант умения открывается со своего уровня класса
    options: (raw.options ?? [])
      .filter((option) => option.value && (option.level ?? 0) <= level)
      .map((option) => {
        const resolved = resolveChoiceValue(kinds, option.value);

        return {
          value: option.value,
          label:
            option.name || getChoiceValueLabel(resolved.kind, resolved.value),
          ...(option.repeatable ? { repeatable: true } : {}),
        };
      }),
    requiredLevel: raw.requiredLevel ?? null,
    onlyIfNotProficient: Boolean(raw.onlyIfNotProficient),
    onlyIfProficient: Boolean(raw.onlyIfProficient),
    expertiseIfProficient: Boolean(raw.expertiseIfProficient),
    grantsExpertise: raw.grants === CHOICE_GRANT_EXPERTISE,
    spellFilter:
      filter || kind === 'cantrip'
        ? {
            level: kind === 'cantrip' ? 0 : (filter?.level ?? null),
            maxLevel: filter?.maxLevel ?? null,
            schools: filter?.schools ?? [],
            classes: filter?.classes ?? [],
            classesFromChoiceKey: filter?.classesFromChoiceKey ?? null,
          }
        : null,
    alwaysPrepared: Boolean(raw.alwaysPrepared),
    abilityBonus: null,
  };
}

/**
 * Характеристики повышения: перечисленные либо все шесть.
 * @param bonus - повышение из механики
 */
function getBonusAbilities(bonus: MechanicsAbilityBonus): Array<AbilityKey> {
  const listed = (bonus.abilities ?? []).flatMap((value) => {
    const key = toAbilityKey(value);

    return key ? [key] : [];
  });

  return listed.length ? listed : [...ABILITY_KEYS];
}

/**
 * Фиксированное ли повышение: характеристик столько, сколько нужно выбрать.
 * @param bonus - повышение из механики
 */
function isFixedAbilityBonus(bonus: MechanicsAbilityBonus): boolean {
  const listed = bonus.abilities ?? [];

  return (
    !bonus.fromChoiceKey
    && listed.length > 0
    && (bonus.count ?? 1) >= listed.length
  );
}

/**
 * Подпись повышения характеристики: «Сила +1».
 * @param ability - характеристика
 * @param bonus - прибавка
 */
function getAbilityBonusLabel(ability: AbilityKey, bonus: number): string {
  return `${ABILITY_LABELS[ability].name} +${bonus}`;
}

/** Поля выбора повышения, общие для всех его видов. */
const ABILITY_BONUS_CHOICE_BASE = {
  kinds: ['abilityBonus'],
  grantsExpertise: false,
  requiredLevel: null,
  onlyIfNotProficient: false,
  onlyIfProficient: false,
  expertiseIfProficient: false,
  spellFilter: null,
  alwaysPrepared: false,
} as const;

/**
 * Выборы складывающихся повышений: каждый нефиксированный элемент — свой
 * выбор с ключом по номеру.
 * @param bonuses - повышения
 * @param keyPrefix - начало ключа выбора; к нему добавляется номер элемента
 * @param defaultUpto - предел, если повышение его не задаёт
 */
function getSummedAbilityBonusChoices(
  bonuses: ReadonlyArray<MechanicsAbilityBonus>,
  keyPrefix: string,
  defaultUpto: number,
): Array<SheetChoice> {
  return bonuses.flatMap((bonus, index) => {
    if (isFixedAbilityBonus(bonus) || bonus.fromChoiceKey) {
      return [];
    }

    const amount = bonus.bonus ?? 1;

    return [
      {
        ...ABILITY_BONUS_CHOICE_BASE,
        key: `${keyPrefix}${index}`,
        kind: 'abilityBonus' as const,
        label: `${CHOICE_KIND_LABELS.abilityBonus} +${amount}`,
        count: Math.max(1, bonus.count ?? 1),
        options: getBonusAbilities(bonus).map((ability) => ({
          value: ability,
          label: getAbilityBonusLabel(ability, amount),
        })),
        abilityBonus: { bonus: amount, upto: bonus.upto ?? defaultUpto },
      },
    ];
  });
}

/**
 * Выборы повышения характеристик. У расы элементы складываются: каждый
 * нефиксированный — свой выбор. У черты элементы — варианты «или»: один
 * выбор из пар «вариант: характеристика».
 * @param mechanics - механика записи
 * @param isSummed - элементы складываются (раса), а не выбираются (черта)
 */
export function getAbilityBonusChoices(
  mechanics: CatalogMechanics,
  isSummed: boolean,
): Array<SheetChoice> {
  const bonuses = mechanics?.abilityBonuses ?? [];

  if (!bonuses.length) {
    return [];
  }

  if (isSummed || bonuses.length === 1) {
    return getSummedAbilityBonusChoices(
      bonuses,
      ABILITY_BONUS_CHOICE_PREFIX,
      isSummed ? ABILITY_SCORE.max : ABILITY_IMPROVEMENT_LIMIT,
    );
  }

  return [
    {
      ...ABILITY_BONUS_CHOICE_BASE,
      key: `${ABILITY_BONUS_CHOICE_PREFIX}variant`,
      kind: 'abilityBonus',
      label: CHOICE_KIND_LABELS.abilityBonus,
      count: 1,
      options: bonuses.flatMap((bonus, index) =>
        getBonusAbilities(bonus).map((ability) => ({
          value: `${index}${ABILITY_VARIANT_SEPARATOR}${ability}`,
          label: getAbilityBonusLabel(ability, bonus.bonus ?? 1),
        })),
      ),
      abilityBonus: { bonus: 1, upto: ABILITY_IMPROVEMENT_LIMIT },
    },
  ];
}

/**
 * Подпись варианта повышения расы без своего названия: «+2, +1» или «+1 ×3».
 * @param variant - вариант
 */
function getAbilityVariantFallbackLabel(
  variant: MechanicsAbilityBonusVariant,
): string {
  return (variant.abilityBonuses ?? [])
    .map((bonus) => {
      const count = Math.max(1, bonus.count ?? 1);

      return `+${bonus.bonus ?? 1}${count > 1 ? ` ×${count}` : ''}`;
    })
    .join(RACE_ABILITY_VARIANT_TEXT.fallbackSeparator);
}

/**
 * Номер выбранного игроком варианта повышения расы; null — не выбран или
 * такого варианта нет.
 * @param source - источник механики
 */
function getChosenAbilityVariantIndex(source: SheetSource): number | null {
  const answer = source.choiceAnswers[RACE_ABILITY_VARIANT_CHOICE_KEY]?.[0];

  if (!answer?.startsWith(RACE_ABILITY_VARIANT_VALUE_PREFIX)) {
    return null;
  }

  const index = Number(answer.slice(RACE_ABILITY_VARIANT_VALUE_PREFIX.length));
  const variants = source.mechanics?.abilityBonusVariants ?? [];

  return Number.isInteger(index) && variants[index] ? index : null;
}

/**
 * Начало ключа выборов внутри варианта расы.
 * @param index - номер варианта
 */
function getAbilityVariantItemPrefix(index: number): string {
  return `${RACE_ABILITY_VARIANT_ITEM_PREFIX}${index}${ABILITY_VARIANT_SEPARATOR}`;
}

/**
 * Выборы вариантов повышения расы («Выберите одно из: (а) +2 и +1;
 * (б) +1 к трём различным»): сначала сам вариант, после ответа — выборы его
 * повышений. Характеристики внутри варианта различны: взятое соседним
 * выбором источника помечается «уже взято».
 * @param source - источник механики
 */
export function getAbilityBonusVariantChoices(
  source: SheetSource,
): Array<SheetChoice> {
  const variants = source.mechanics?.abilityBonusVariants ?? [];

  if (!variants.length || !SUMMED_ABILITY_BONUS_KINDS.has(source.kind)) {
    return [];
  }

  const pick: SheetChoice = {
    ...ABILITY_BONUS_CHOICE_BASE,
    key: RACE_ABILITY_VARIANT_CHOICE_KEY,
    kind: 'abilityBonus',
    label: RACE_ABILITY_VARIANT_TEXT.label,
    count: 1,
    options: variants.map((variant, index) => ({
      value: `${RACE_ABILITY_VARIANT_VALUE_PREFIX}${index}`,
      label: variant.name || getAbilityVariantFallbackLabel(variant),
    })),
    abilityBonus: null,
  };

  const index = getChosenAbilityVariantIndex(source);
  const chosen = index === null ? undefined : variants[index];

  if (index === null || !chosen) {
    return [pick];
  }

  return [
    pick,
    ...getSummedAbilityBonusChoices(
      chosen.abilityBonuses ?? [],
      getAbilityVariantItemPrefix(index),
      ABILITY_SCORE.max,
    ),
  ];
}

/**
 * Уровень, на котором считается источник: у класса и его умений — уровень
 * класса, у остального — уровень персонажа.
 * @param document - лист персонажа
 * @param source - источник механики
 */
export function getSourceLevel(
  document: SheetDocument,
  source: SheetSource,
): number {
  const owner = source.classId
    ? document.classes.find((sheetClass) => sheetClass.id === source.classId)
    : undefined;

  return owner?.level ?? getCharacterLevel(document.classes);
}

/**
 * Все выборы источника на уровне: из механики и повышения характеристик.
 * Выборы, открывающиеся позже, не показываются.
 * @param source - источник механики
 * @param level - уровень источника
 */
export function getSourceChoices(
  source: SheetSource,
  level: number,
): Array<SheetChoice> {
  const choices = (source.mechanics?.choices ?? []).flatMap((raw) => {
    const choice = toSheetChoice(raw, level);

    return choice && (choice.requiredLevel ?? 0) <= level ? [choice] : [];
  });

  return [
    ...getAbilityBonusChoices(
      source.mechanics,
      SUMMED_ABILITY_BONUS_KINDS.has(source.kind),
    ),
    ...getAbilityBonusVariantChoices(source),
    ...choices,
  ];
}

/**
 * Характеристика заклинаний источника: заданная записью либо выбранная
 * игроком («Интеллект, Мудрость или Харизма» у рас и черт); null — запись
 * её не задаёт или игрок ещё не ответил.
 * @param source - источник механики
 * @param level - уровень источника
 */
export function getSourceSpellcastingAbility(
  source: SheetSource,
  level: number,
): AbilityKey | null {
  const fixed = toAbilityKey(source.mechanics?.spells?.spellcastingAbility);

  if (fixed) {
    return fixed;
  }

  const choice = getSourceChoices(source, level).find(
    (candidate) => candidate.kind === 'spellcastingAbility',
  );

  return toAbilityKey(choice ? source.choiceAnswers[choice.key]?.[0] : null);
}

/**
 * Что уже есть у персонажа без учёта самого источника: по этому выбор
 * помечает варианты.
 * @param document - лист персонажа
 * @param sourceId - источник, чьи выдачи не учитываются; null — учитывать все
 */
export function buildChoiceContext(
  document: SheetDocument,
  sourceId: string | null,
): ChoiceContext {
  const own = document.proficiencyGrants.find(
    (grant) => grant.sourceId === sourceId,
  );

  const skills = { ...document.skills };

  for (const skill of own?.skills ?? []) {
    if (skills[skill] === 'proficient') {
      skills[skill] = 'none';
    }
  }

  for (const skill of own?.expertise ?? []) {
    if (skills[skill] === 'expertise') {
      skills[skill] = own?.skills.includes(skill) ? 'none' : 'proficient';
    }
  }

  const others = getGrantedProficiencyLists(
    document.proficiencyGrants.filter((grant) => grant.sourceId !== sourceId),
  );

  return {
    skills,
    savingThrows: document.savingThrows.filter(
      (ability) => !own?.savingThrows.includes(ability),
    ),
    languages: others.languages,
    tools: others.tools,
    ownTools: document.proficiencies.tools.map((tool) => tool.name),
    toolExpertise: [...others.toolExpertise, ...document.ownToolExpertise],
    spellNames: document.spells
      .filter((spell) => spell.sourceId !== sourceId)
      .map((spell) => spell.name.toLowerCase()),
    knownSpells: uniqBy(
      document.spells.flatMap(({ url, name, level }) =>
        url ? [{ url, name, level }] : [],
      ),
      (spell) => spell.url,
    ),
    takenValues: [],
  };
}

/**
 * Что нужно знать о персонаже для одного выбора источника. Взятое соседними
 * выборами повторно не предлагается, а выбору «из того, чем владеете» оно,
 * наоборот, и нужно: черта даёт навык и тут же компетентность в любом из
 * имеющихся. Особенность (боевой стиль) дважды не берут и разными умениями:
 * чемпион и мультикласс выбирают новый стиль, а не прежний. Вариантов без
 * карточки справочника это не касается: две копии магического предмета вправе
 * обе быть «обычным магическим предметом».
 * @param document - лист персонажа
 * @param source - источник выбора
 * @param choice - выбор
 */
export function getChoiceContext(
  document: SheetDocument,
  source: SheetSource,
  choice: SheetChoice,
): ChoiceContext {
  const context = buildChoiceContext(document, source.id);

  if (!choice.onlyIfProficient) {
    const takenElsewhere =
      choice.kind === 'option'
        ? document.sources
            .filter(({ id }) => id !== source.id)
            .flatMap(({ choiceAnswers }) => Object.values(choiceAnswers).flat())
            .filter(isCatalogUrl)
        : [];

    return {
      ...context,
      takenValues: [
        ...Object.entries(source.choiceAnswers)
          .filter(([key]) => key !== choice.key)
          .flatMap(([, values]) => values),
        ...takenElsewhere,
      ],
    };
  }

  const siblings = mergeGrantedProficiencies(
    getMechanicsProficiencies(source.mechanics),
    ...getSourceChoices(source, getSourceLevel(document, source))
      .filter((sibling) => sibling.key !== choice.key)
      .map((sibling) =>
        getChoiceGrantedProficiencies(
          sibling,
          getChoiceAnswers(source, sibling),
          context,
        ),
      ),
  );

  const skills = { ...context.skills };

  for (const skill of siblings.skills) {
    if (!isSkillProficient(skills[skill])) {
      skills[skill] = 'proficient';
    }
  }

  for (const skill of siblings.expertise) {
    skills[skill] = 'expertise';
  }

  return {
    ...context,
    skills,
    tools: uniq([...context.tools, ...siblings.tools]),
    toolExpertise: [...context.toolExpertise, ...siblings.toolExpertise],
  };
}

/**
 * Инструменты, которыми персонаж владеет: выданные и вписанные игроком.
 * @param context - что уже есть у персонажа
 */
function getOwnedTools(context: ChoiceContext): Array<string> {
  return uniqBy(
    [...context.tools, ...context.ownTools],
    normalizeProficiencyName,
  );
}

/**
 * Пометка инструмента в выборе.
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 * @param tool - название инструмента
 */
function getToolOptionState(
  choice: SheetChoice,
  context: ChoiceContext,
  tool: string,
): Pick<SheetChoiceOption, 'hint' | 'disabled'> {
  const isOwned = includesTool(getOwnedTools(context), tool);
  const isExpert = isOwned && includesTool(context.toolExpertise, tool);

  if (isExpert && (choice.grantsExpertise || choice.expertiseIfProficient)) {
    return { hint: CHOICE_HINTS.expertise, disabled: true };
  }

  if (!isOwned && choice.onlyIfProficient) {
    return { disabled: true };
  }

  if (choice.grantsExpertise) {
    return {};
  }

  if (isOwned && choice.expertiseIfProficient) {
    return { hint: CHOICE_HINTS.becomesExpertise };
  }

  // Вписанное игроком взять можно: выбор и оформит это владение
  return includesTool(context.tools, tool)
    ? { hint: CHOICE_HINTS.proficient, disabled: true }
    : {};
}

/**
 * Пометка навыка в выборе.
 * @param choice - выбор
 * @param kind - вид варианта: владение или компетентность
 * @param context - что уже есть у персонажа
 * @param skill - навык варианта
 */
function getSkillOptionState(
  choice: SheetChoice,
  kind: ChoiceKind,
  context: ChoiceContext,
  skill: SkillKey,
): Pick<SheetChoiceOption, 'hint' | 'disabled'> {
  const proficiency = context.skills[skill] ?? 'none';

  if (kind === 'expertise') {
    if (proficiency === 'expertise') {
      return { hint: CHOICE_HINTS.expertise, disabled: true };
    }

    // «Получаете владение, и бонус мастерства удваивается»: без отметки
    // «только то, чем владеет» выбор даёт и владение, и компетентность
    return proficiency === 'proficient' || !choice.onlyIfProficient
      ? {}
      : { disabled: true };
  }

  if (!isSkillProficient(proficiency)) {
    return choice.onlyIfProficient ? { disabled: true } : {};
  }

  if (choice.expertiseIfProficient && proficiency === 'proficient') {
    return { hint: CHOICE_HINTS.becomesExpertise };
  }

  return {
    hint:
      proficiency === 'expertise'
        ? CHOICE_HINTS.expertise
        : CHOICE_HINTS.proficient,
    disabled: choice.onlyIfNotProficient,
  };
}

/**
 * Значения выбора по его виду, когда запись их не перечислила; null — пул
 * собирается поиском по справочнику.
 * @param kind - вид выбора
 */
function getDefaultChoiceValues(kind: ChoiceKind): Array<string> | null {
  switch (kind) {
    case 'skill':
    case 'expertise': {
      return [...SKILL_KEYS];
    }
    case 'savingThrow':
    case 'ability':
    case 'spellcastingAbility': {
      return [...ABILITY_KEYS];
    }
    case 'language': {
      return [...LANGUAGE_CHOICE_KEYS];
    }
    case 'damageType': {
      return [...DAMAGE_TYPE_CHOICE_KEYS];
    }
    case 'armor': {
      return Object.keys(ARMOR_PROFICIENCY_LABELS);
    }
    default: {
      return null;
    }
  }
}

/**
 * Пометка варианта: уже есть у персонажа или взят соседним выбором.
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 * @param option - вариант
 */
function decorateChoiceOption(
  choice: SheetChoice,
  context: ChoiceContext,
  option: ChoiceListedOption,
): SheetChoiceOption {
  if (!option.repeatable && context.takenValues.includes(option.value)) {
    return { ...option, hint: CHOICE_HINTS.taken, disabled: true };
  }

  const { kind, value } = resolveChoiceValue(choice.kinds, option.value);
  const skill = toSkillKey(value);

  if ((kind === 'skill' || kind === 'expertise') && skill) {
    return { ...option, ...getSkillOptionState(choice, kind, context, skill) };
  }

  if (kind === 'savingThrow') {
    const ability = toAbilityKey(value);

    return ability && context.savingThrows.includes(ability)
      ? {
          ...option,
          hint: CHOICE_HINTS.proficient,
          disabled: choice.onlyIfNotProficient,
        }
      : option;
  }

  if (kind === 'tool') {
    return { ...option, ...getToolOptionState(choice, context, option.label) };
  }

  if (kind === 'language') {
    const isOwned = context.languages.some(
      (name) => name.toLowerCase() === option.label.toLowerCase(),
    );

    return isOwned
      ? { ...option, hint: CHOICE_HINTS.known, disabled: true }
      : option;
  }

  if (isSpellKind(kind)) {
    return !choice.onlyIfProficient
      && context.spellNames.includes(option.label.toLowerCase())
      ? { ...option, hint: CHOICE_HINTS.known, disabled: true }
      : option;
  }

  return option;
}

/**
 * Заклинания листа, подходящие выбору «из своей книги»: по кругу фильтра.
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 */
function getKnownSpellOptions(
  choice: SheetChoice,
  context: ChoiceContext,
): Array<ChoiceListedOption> {
  const level = choice.spellFilter?.level ?? null;
  const maxLevel = choice.spellFilter?.maxLevel ?? null;

  return context.knownSpells
    .filter(
      (spell) =>
        (level === null || spell.level === level)
        && (maxLevel === null || spell.level <= maxLevel),
    )
    .map((spell) => ({ value: spell.url, label: spell.name }));
}

/**
 * Варианты одного вида, известные без запроса к справочнику: перечисленные
 * записью, все значения вида либо инструменты и заклинания, которые у
 * персонажа уже есть;
 * null — варианты вида нужно искать. Запись, перечислившая варианты только
 * одного вида, остальные виды не ограничивает: «Акробатика, Выступление или
 * язык на ваш выбор».
 * @param choice - выбор
 * @param kind - вид
 * @param context - что уже есть у персонажа
 */
function getKindOptions(
  choice: SheetChoice,
  kind: ChoiceKind,
  context: ChoiceContext,
): Array<ChoiceListedOption> | null {
  const listed = choice.options.filter(
    (option) => resolveChoiceValue(choice.kinds, option.value).kind === kind,
  );

  if (listed.length) {
    return listed;
  }

  if (kind === 'tool' && choice.onlyIfProficient) {
    return getOwnedTools(context).map((name) => ({
      value: toChoiceAnswer(choice, kind, name),
      label: name,
    }));
  }

  if (isSpellKind(kind) && choice.onlyIfProficient) {
    return getKnownSpellOptions(choice, context);
  }

  return (
    getDefaultChoiceValues(kind)?.map((value) => ({
      value,
      label: getChoiceValueLabel(kind, value),
    })) ?? null
  );
}

/**
 * Варианты выбора, которые известны без запроса к справочнику: перечисленные
 * записью или все значения вида. null — пул нужно искать в справочнике
 * (заклинания, черты, особенности, инструменты без списка).
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 */
export function getStaticChoiceOptions(
  choice: SheetChoice,
  context: ChoiceContext,
): Array<SheetChoiceOption> | null {
  const lists = choice.kinds.flatMap((kind) => {
    const options = getKindOptions(choice, kind, context);

    return options ? [options] : [];
  });

  return lists.length
    ? lists
        .flat()
        .map((option) => decorateChoiceOption(choice, context, option))
    : null;
}

/**
 * Виды выбора, варианты которых ищут в справочнике.
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 */
export function getSearchedChoiceKinds(
  choice: SheetChoice,
  context: ChoiceContext,
): Array<ChoiceKind> {
  return choice.kinds.filter(
    (kind) => getKindOptions(choice, kind, context) === null,
  );
}

/**
 * Подсказка поля, когда варианты выбора есть только в справочнике.
 * @param kinds - виды, которые ищут в справочнике
 */
export function getChoiceSearchPlaceholder(
  kinds: ReadonlyArray<ChoiceKind>,
): string {
  return kinds.some(isSpellKind)
    ? CHOICE_TEXT.spellSearchHint
    : CHOICE_TEXT.searchHint;
}

/**
 * Пояснение смешанного выбора: что из него ищут в справочнике.
 * @param kinds - виды, которые ищут в справочнике
 */
export function getMixedSearchHint(kinds: ReadonlyArray<ChoiceKind>): string {
  const hasTools = kinds.includes('tool');
  const hasWeapons = kinds.includes('weapon');

  if (hasTools && hasWeapons) {
    return CHOICE_TEXT.mixedSearchHint;
  }

  if (hasTools) {
    return CHOICE_TEXT.toolSearchHint;
  }

  return hasWeapons ? CHOICE_TEXT.weaponSearchHint : CHOICE_TEXT.searchHint;
}

/**
 * Помечает варианты пула из справочника тем, что у персонажа уже есть.
 * @param choice - выбор
 * @param context - что уже есть у персонажа
 * @param options - варианты пула
 */
export function decorateChoiceOptions(
  choice: SheetChoice,
  context: ChoiceContext,
  options: ReadonlyArray<SheetChoiceOption>,
): Array<SheetChoiceOption> {
  return options.map((option) => ({
    ...option,
    ...decorateChoiceOption(choice, context, option),
  }));
}

/**
 * Выдачи навыков: уже имеющееся владение при `expertiseIfProficient`
 * становится компетентностью.
 * @param choice - выбор
 * @param kind - владение или компетентность
 * @param answers - выбранные навыки
 * @param context - что уже есть у персонажа без источника
 */
function getGrantedSkills(
  choice: SheetChoice,
  kind: 'skill' | 'expertise',
  answers: ReadonlyArray<string>,
  context: ChoiceContext,
): Pick<GrantedProficiencies, 'skills' | 'expertise'> {
  const skills = answers.flatMap((value) => {
    const key = toSkillKey(value);

    return key ? [key] : [];
  });

  if (kind === 'expertise') {
    return {
      skills: choice.onlyIfProficient
        ? []
        : skills.filter((skill) => !isSkillProficient(context.skills[skill])),
      expertise: skills,
    };
  }

  return {
    skills: skills.filter(
      (skill) =>
        !choice.expertiseIfProficient
        || !isSkillProficient(context.skills[skill]),
    ),
    expertise: choice.expertiseIfProficient
      ? skills.filter((skill) => context.skills[skill] === 'proficient')
      : [],
  };
}

/**
 * Выдачи инструментов: владение и, если выбор её даёт, компетентность.
 * @param choice - выбор
 * @param tools - названия инструментов
 * @param context - что уже есть у персонажа без источника
 */
function getGrantedTools(
  choice: SheetChoice,
  tools: ReadonlyArray<string>,
  context: ChoiceContext,
): Pick<GrantedProficiencies, 'tools' | 'toolExpertise'> {
  if (choice.grantsExpertise) {
    return {
      tools: choice.onlyIfProficient ? [] : [...tools],
      toolExpertise: [...tools],
    };
  }

  const owned = getOwnedTools(context);

  return {
    tools: [...tools],
    toolExpertise: choice.expertiseIfProficient
      ? tools.filter((tool) => includesTool(owned, tool))
      : [],
  };
}

/**
 * Выдачи владений из ответа на выбор. В смешанном выборе каждый ответ
 * разбирается по своему виду.
 * @param choice - выбор
 * @param answers - выбранные значения
 * @param context - что уже есть у персонажа без источника
 */
export function getChoiceGrantedProficiencies(
  choice: SheetChoice,
  answers: ReadonlyArray<string>,
  context: ChoiceContext,
): GrantedProficiencies {
  const resolved = answers.map((answer) => ({
    ...resolveChoiceValue(choice.kinds, answer),
    // Варианты мастерской называют инструмент и оружие адресом записи
    label: getChoiceAnswerLabel(choice, answer),
  }));

  return mergeGrantedProficiencies(
    ...choice.kinds.map((kind): GrantedProficiencies => {
      const granted = createEmptyGrantedProficiencies();
      const own = resolved.filter((answer) => answer.kind === kind);
      const values = own.map((answer) => answer.value);
      const labels = own.map((answer) => answer.label);

      switch (kind) {
        case 'skill':
        case 'expertise': {
          return {
            ...granted,
            ...getGrantedSkills(choice, kind, values, context),
          };
        }
        case 'savingThrow': {
          return {
            ...granted,
            savingThrows: values.flatMap((value) => {
              const key = toAbilityKey(value);

              return key ? [key] : [];
            }),
          };
        }
        case 'language': {
          return { ...granted, languages: values.map(getLanguageLabel) };
        }
        case 'tool': {
          return { ...granted, ...getGrantedTools(choice, labels, context) };
        }
        case 'weapon': {
          return { ...granted, weapons: labels };
        }
        case 'armor': {
          return { ...granted, armor: toArmorGroupNames(values) };
        }
        default: {
          return granted;
        }
      }
    }),
  );
}

/**
 * Ответы источника на выбор, ограниченные нужным количеством.
 * @param source - источник механики
 * @param choice - выбор
 */
export function getChoiceAnswers(
  source: SheetSource,
  choice: SheetChoice,
): Array<string> {
  return (source.choiceAnswers[choice.key] ?? []).slice(0, choice.count);
}

/**
 * Всё, что источник выдаёт: владения без выбора и выбранное игроком.
 * @param document - лист персонажа
 * @param source - источник механики
 */
export function getSourceGrantedProficiencies(
  document: SheetDocument,
  source: SheetSource,
): GrantedProficiencies {
  const level = getSourceLevel(document, source);
  const context = buildChoiceContext(document, source.id);

  const chosen = getSourceChoices(source, level).map((choice) =>
    getChoiceGrantedProficiencies(
      choice,
      getChoiceAnswers(source, choice),
      context,
    ),
  );

  return mergeGrantedProficiencies(
    getMechanicsProficiencies(source.mechanics),
    ...chosen,
  );
}

/**
 * Прибавка к характеристикам: складывает прибавку к каждой названной.
 * @param target - накопленные прибавки
 * @param abilities - характеристики
 * @param bonus - прибавка
 */
function addAbilityBonus(
  target: AbilityBonuses,
  abilities: ReadonlyArray<AbilityKey>,
  bonus: number,
): AbilityBonuses {
  return abilities.reduce<AbilityBonuses>(
    (result, ability) => ({
      ...result,
      [ability]: (result[ability] ?? 0) + bonus,
    }),
    target,
  );
}

/**
 * Прибавки к характеристикам, которые источник хочет применить: фиксированные
 * повышения, выбранные игроком и (у «Увеличения характеристик») названные в
 * ответе.
 * @param source - источник механики
 */
export function getSourceAbilityIncreases(source: SheetSource): AbilityBonuses {
  const answersOf = (key: string): Array<AbilityKey> =>
    (source.choiceAnswers[key] ?? []).flatMap((value) => {
      const ability = toAbilityKey(value);

      return ability ? [ability] : [];
    });

  if (source.kind === 'asi') {
    return addAbilityBonus({}, answersOf(source.kind), 1);
  }

  const bonuses = source.mechanics?.abilityBonuses ?? [];
  const isSummed = SUMMED_ABILITY_BONUS_KINDS.has(source.kind);

  if (!isSummed && bonuses.length > 1) {
    return (
      source.choiceAnswers[`${ABILITY_BONUS_CHOICE_PREFIX}variant`] ?? []
    ).reduce<AbilityBonuses>((result, value) => {
      const [indexText, abilityText] = value.split(ABILITY_VARIANT_SEPARATOR);
      const ability = toAbilityKey(abilityText);
      const bonus = bonuses[Number(indexText)];

      return ability && bonus
        ? addAbilityBonus(result, [ability], bonus.bonus ?? 1)
        : result;
    }, {});
  }

  const own = sumAbilityBonusIncreases(
    {},
    bonuses,
    ABILITY_BONUS_CHOICE_PREFIX,
    answersOf,
  );

  const variantIndex = isSummed ? getChosenAbilityVariantIndex(source) : null;

  const variant =
    variantIndex === null
      ? undefined
      : source.mechanics?.abilityBonusVariants?.[variantIndex];

  return variantIndex === null || !variant
    ? own
    : sumAbilityBonusIncreases(
        own,
        variant.abilityBonuses ?? [],
        getAbilityVariantItemPrefix(variantIndex),
        answersOf,
      );
}

/**
 * Складывает прибавки повышений: привязанные к выбору, фиксированные и
 * выбранные игроком по ключу `<начало><номер>`.
 * @param target - накопленные прибавки
 * @param bonuses - повышения
 * @param keyPrefix - начало ключа выбора повышения
 * @param answersOf - ответы игрока по ключу выбора
 */
function sumAbilityBonusIncreases(
  target: AbilityBonuses,
  bonuses: ReadonlyArray<MechanicsAbilityBonus>,
  keyPrefix: string,
  answersOf: (key: string) => Array<AbilityKey>,
): AbilityBonuses {
  return bonuses.reduce<AbilityBonuses>((result, bonus, index) => {
    const amount = bonus.bonus ?? 1;

    if (bonus.fromChoiceKey) {
      return addAbilityBonus(result, answersOf(bonus.fromChoiceKey), amount);
    }

    if (isFixedAbilityBonus(bonus)) {
      return addAbilityBonus(result, getBonusAbilities(bonus), amount);
    }

    return addAbilityBonus(
      result,
      uniq(answersOf(`${keyPrefix}${index}`)).slice(
        0,
        Math.max(1, bonus.count ?? 1),
      ),
      amount,
    );
  }, target);
}

/**
 * Предел характеристики для прибавок источника: у расы — общий предел
 * характеристики, у черт и «Увеличения характеристик» — 20.
 * @param source - источник механики
 */
export function getSourceAbilityLimit(source: SheetSource): number {
  const explicit = (source.mechanics?.abilityBonuses ?? []).find(
    (bonus) => bonus.upto,
  )?.upto;

  if (explicit) {
    return explicit;
  }

  return SUMMED_ABILITY_BONUS_KINDS.has(source.kind)
    ? ABILITY_SCORE.max
    : ABILITY_IMPROVEMENT_LIMIT;
}

/**
 * Невыполненные выборы всех источников листа.
 * @param document - лист персонажа
 */
export function getPendingChoices(
  document: SheetDocument,
): Array<PendingChoice> {
  return document.sources.flatMap((source) =>
    getSourceChoices(source, getSourceLevel(document, source)).flatMap(
      (choice) => {
        const missing = choice.count - getChoiceAnswers(source, choice).length;

        return missing > 0 ? [{ source, choice, missing }] : [];
      },
    ),
  );
}

/**
 * Источники, у которых после повышения уровня вырос выбор или открылся
 * новый: манёвры, воззвания, инфузии. Источники, взятые самим повышением,
 * сюда не входят.
 * @param before - лист до повышения
 * @param after - лист после повышения
 */
export function getGrownSourceIds(
  before: SheetDocument,
  after: SheetDocument,
): Array<string> {
  const previous = new Map(before.sources.map((source) => [source.id, source]));

  return after.sources.flatMap((source) => {
    const old = previous.get(source.id);

    if (!old) {
      return [];
    }

    const counts = new Map(
      getSourceChoices(old, getSourceLevel(before, old)).map((choice) => [
        choice.key,
        choice.count,
      ]),
    );

    const isGrown = getSourceChoices(
      source,
      getSourceLevel(after, source),
    ).some((choice) => choice.count > (counts.get(choice.key) ?? 0));

    return isGrown ? [source.id] : [];
  });
}

/**
 * Карточка справочника, описывающая вариант выбора: заклинания, черты и
 * особенности называются адресом, инструменты и оружие — адресом из поиска.
 * @param kind - вид выбора
 * @param value - значение варианта
 * @param url - адрес записи из поиска по справочнику
 */
export function getChoiceOptionDetail(
  kind: ChoiceKind,
  value: string,
  url?: string,
): SheetChoiceOption['detail'] {
  const path = url || (value.startsWith('/') ? value : '');

  if (!path) {
    return undefined;
  }

  switch (kind) {
    case 'spell':
    case 'cantrip': {
      return { type: 'spell', path };
    }
    case 'feat': {
      return { type: 'feat', path };
    }
    case 'option': {
      return { type: 'option', path };
    }
    case 'weapon': {
      return { type: 'weapon', path };
    }
    case 'tool': {
      return { type: 'item', path };
    }
    default: {
      return undefined;
    }
  }
}

/**
 * Группа варианта в окне выбора: навыки — по характеристике, как в списке
 * навыков листа; прочие варианты идут одним списком.
 * @param kind - вид выбора
 * @param value - значение варианта
 */
export function getChoiceOptionGroup(
  kind: ChoiceKind,
  value: string,
): string | undefined {
  if (kind !== 'skill' && kind !== 'expertise') {
    return undefined;
  }

  const skill = toSkillKey(value);

  return skill ? ABILITY_LABELS[SKILL_INFO[skill].ability].name : undefined;
}

/**
 * Вариант выбора с группой и карточкой описания.
 * @param kinds - виды выбора
 * @param option - вариант
 * @param url - адрес записи из поиска по справочнику
 */
export function withChoiceOptionDetail(
  kinds: ReadonlyArray<ChoiceKind>,
  option: SheetChoiceOption,
  url?: string,
): SheetChoiceOption {
  const { kind, value } = resolveChoiceValue(kinds, option.value);
  const detail = getChoiceOptionDetail(kind, value, url);

  const group =
    getChoiceOptionGroup(kind, value)
    ?? (kinds.length > 1 ? CHOICE_KIND_LABELS[kind] : undefined);

  return {
    ...option,
    ...(detail ? { detail } : {}),
    ...(group ? { group } : {}),
  };
}
