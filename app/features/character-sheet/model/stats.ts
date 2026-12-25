import type { EXTRA_SPEED_KEYS } from './constants';
import type { MechanicsModifiers } from './mechanics';
import type { AbilityScores, SheetDocument } from './schema';
import type { CustomBonusContext } from './skills';
import type {
  AbilityKey,
  ArmorClassBreakdown,
  EffectCarrier,
  EncumbranceLevel,
  FormulaContext,
  SheetArmorState,
  SheetDefences,
  SheetSense,
  SheetStats,
  SkillKey,
  SpeedKey,
  WeaponEffects,
} from './types';

import { clamp, uniq } from 'es-toolkit';

import {
  ABILITY_EFFECT_KEYS,
  ABILITY_KEYS,
  ABILITY_SCORE,
  ARMOR_CLASS_TEXT,
  ARMOR_DEXTERITY_LIMIT,
  CONDITION_LABELS,
  DAMAGE_DEFENCE_KINDS,
  DAMAGE_TYPE_INFO,
  DARKVISION_SENSE,
  DEFAULT_INITIATIVE_ABILITY,
  EFFECT_KEYS,
  HEAVY_ENCUMBRANCE_ABILITIES,
  OWN_SENSE_KEYS,
  SENSE_BY_EFFECT_KEY,
  SENSE_LABELS,
  SKILL_EFFECT_KEYS,
  SKILL_KEYS,
  SPEED_ZERO_FLAG,
  UNARMORED_ARMOR_CLASS,
} from './constants';
import { createFormulaContext } from './counters';
import { getEffectDamage } from './effectDamage';
import {
  applyCarriedChanges,
  collectAppliedEffects,
  collectEffectCarriers,
  getCarriedChanges,
  getEffectDefences,
  getEffectFlags,
  getEffectValue,
  getSheetArmorState,
  isItemMechanicsActive,
  isSavingThrowAutoFailed,
} from './effects';
import {
  getAttunementBreakdown,
  getCarriedWeight,
  getCarryingBreakdown,
  getCarryingSpeedPenalty,
  getEncumbrance,
  isArmorTooHeavy,
} from './inventory';
import {
  getUnproficientArmor,
  withUnproficientArmorFlags,
} from './proficiencies';
import {
  getAbilityBonusesTotal,
  getProficiencyBonusBase,
  getSavingThrowAbility,
  getSpeedBonusesTotal,
} from './settings';
import { getCustomBonusesTotal, getSkillAbility } from './skills';
import {
  getAbilityModifier,
  getCharacterLevel,
  getSkillProficiency,
  getSkillProficiencyBonus,
} from './utils';

/*
 * Итоги листа с механикой: модификаторы источников (`mechanics.modifiers`) и
 * активные эффекты поверх значений, которые лист считал и раньше. Ручные
 * поля листа остаются основой: эффекты и механика их доводят, а не
 * заменяют.
 */

/** Пассивная проверка: 10 + бонус навыка. */
const PASSIVE_CHECK_BASE = 10;

/** Сложность спасброска от заклинаний: 8 + мастерство + модификатор. */
const SPELL_SAVE_DC_BASE = 8;

/** Модификаторы одного источника с тем, что нужно для их подсчёта. */
interface SourceModifiersEntry {
  modifiers: NonNullable<MechanicsModifiers>;
  characterLevel: number | null;
  choiceAnswers: Record<string, Array<string>>;
}

/**
 * Модификаторы всех источников листа.
 * @param document - лист персонажа
 */
function getSourceModifiers(
  document: SheetDocument,
): Array<SourceModifiersEntry> {
  return document.sources.flatMap((source) =>
    source.mechanics?.modifiers
      ? [
          {
            modifiers: source.mechanics.modifiers,
            characterLevel: source.characterLevel,
            choiceAnswers: source.choiceAnswers,
          },
        ]
      : [],
  );
}

/**
 * Характеристики со своими бонусами и после эффектов
 * `ability.<характеристика>`. Формулы в них считаются от исходных
 * модификаторов — иначе прибавка к Силе зависела бы от самой себя.
 * @param document - лист персонажа
 * @param carriers - носители эффектов
 * @param armor - состояние доспеха
 */
export function getEffectiveAbilities(
  document: SheetDocument,
  carriers: ReadonlyArray<EffectCarrier>,
  armor: SheetArmorState,
): AbilityScores {
  const context = createFormulaContext(document);

  const raise = (key: AbilityKey): number =>
    clamp(
      getEffectValue(
        carriers,
        `${EFFECT_KEYS.abilityPrefix}${ABILITY_EFFECT_KEYS[key]}`,
        document.abilities[key] + getAbilityBonusesTotal(document, key),
        armor,
        context,
      ),
      ABILITY_SCORE.min,
      ABILITY_SCORE.max,
    );

  return {
    STRENGTH: raise('STRENGTH'),
    DEXTERITY: raise('DEXTERITY'),
    CONSTITUTION: raise('CONSTITUTION'),
    INTELLIGENCE: raise('INTELLIGENCE'),
    WISDOM: raise('WISDOM'),
    CHARISMA: raise('CHARISMA'),
  };
}

/** Надетый доспех с лучшим КД: основа, предел Ловкости и название. */
interface BodyArmor {
  value: number;
  limit: number | null;
  name: string;
}

/**
 * Лучший надетый доспех (не щит); null — доспеха нет.
 * @param document - лист персонажа
 */
function getBodyArmor(document: SheetDocument): BodyArmor | null {
  return document.inventory.reduce<BodyArmor | null>((best, item) => {
    if (
      !item.isEquipped
      || item.quantity <= 0
      || !item.armor
      || item.armor.category === 'SHIELD'
    ) {
      return best;
    }

    const value = item.armor.baseArmorClass + item.armor.bonus;

    return !best || value > best.value
      ? {
          value,
          limit: ARMOR_DEXTERITY_LIMIT[item.armor.category],
          name: item.name,
        }
      : best;
  }, null);
}

/**
 * Прибавка надетых щитов.
 * @param document - лист персонажа
 */
function getShieldArmorClass(document: SheetDocument): number {
  return document.inventory.reduce(
    (sum, item) =>
      item.isEquipped && item.quantity > 0 && item.armor?.category === 'SHIELD'
        ? sum + item.armor.baseArmorClass + item.armor.bonus
        : sum,
    0,
  );
}

/**
 * КД с разбором по слагаемым. Своё значение игрока — основа, к которой
 * прибавляются выбранные характеристики, свой бонус, модификаторы источников
 * и эффекты. Иначе тело считается по доспеху (Ловкость — в пределах его
 * категории или своего предела), затем эффекты задают его заменой («Защита
 * без доспехов» — `10+@mod.dex+@mod.con` при `self.armor === none`), сверху —
 * остальные выбранные характеристики, щиты, свой бонус, модификаторы
 * источников и прибавки эффектов. Числовая замена без условия («КД не ниже
 * 16») применяется к итогу.
 * @param document - лист с характеристиками после эффектов
 * @param carriers - носители эффектов
 * @param armor - состояние доспеха
 * @param context - значения листа для формул
 */
export function getArmorClassBreakdown(
  document: SheetDocument,
  carriers: ReadonlyArray<EffectCarrier>,
  armor: SheetArmorState,
  context: FormulaContext,
): ArmorClassBreakdown {
  const changes = getCarriedChanges(carriers, EFFECT_KEYS.armorClass, armor);

  const isTotalChange = (entry: (typeof changes)[number]): boolean =>
    entry.change.mode !== 'add'
    && !entry.change.condition
    && /^-?\d+$/.test(entry.change.value.trim());

  const addChanges = changes.filter((entry) => entry.change.mode === 'add');
  const totalChanges = changes.filter(isTotalChange);

  const bodyChanges = changes.filter(
    (entry) => entry.change.mode !== 'add' && !isTotalChange(entry),
  );

  const modifiers = context.abilityModifiers;
  const abilities = uniq(document.armorClassAbilities);
  const ownBonus = document.armorClassBonus;

  const featureBonus = getSourceModifiers(document).reduce(
    (sum, entry) => sum + (entry.modifiers.armorClassBonus ?? 0),
    0,
  );

  /**
   * Итог поверх известной части: прибавки эффектов, затем замена итога.
   * @param known - сумма известных слагаемых
   */
  const finish = (known: number): { value: number; source: string | null } => {
    const withAdds = applyCarriedChanges(known, addChanges, context);
    const total = applyCarriedChanges(withAdds.value, totalChanges, context);

    return { value: total.value, source: total.replacedBy };
  };

  /**
   * Модификаторы характеристик, которые идут в КД целиком.
   * @param keys - характеристики
   */
  const toExtras = (
    keys: ReadonlyArray<AbilityKey>,
  ): ArmorClassBreakdown['extraAbilities'] =>
    keys.map((ability) => ({ ability, modifier: modifiers[ability] }));

  if (document.armorClassOverride !== null) {
    const extraAbilities = toExtras(abilities);

    const known =
      document.armorClassOverride
      + ownBonus
      + featureBonus
      + extraAbilities.reduce((sum, extra) => sum + extra.modifier, 0);

    const total = finish(known);

    return {
      value: total.value,
      isCustom: true,
      bodyLabel: ARMOR_CLASS_TEXT.valueTitle,
      bodyValue: document.armorClassOverride,
      dexterity: null,
      shield: 0,
      ownBonus,
      featureBonus,
      effectBonus: total.value - known,
      extraAbilities,
      source: total.source,
    };
  }

  const bodyArmor = getBodyArmor(document);
  const hasDexterity = abilities.includes('DEXTERITY');
  const limit = document.armorClassDexLimit ?? bodyArmor?.limit ?? null;

  const dexterityPart = hasDexterity
    ? Math.min(modifiers.DEXTERITY, limit ?? modifiers.DEXTERITY)
    : 0;

  const body = applyCarriedChanges(
    (bodyArmor?.value ?? UNARMORED_ARMOR_CLASS) + dexterityPart,
    bodyChanges,
    context,
  );

  const extraAbilities = toExtras(
    abilities.filter((ability) => ability !== 'DEXTERITY'),
  );

  const shield = getShieldArmorClass(document);

  const known =
    body.value
    + shield
    + ownBonus
    + featureBonus
    + extraAbilities.reduce((sum, extra) => sum + extra.modifier, 0);

  const total = finish(known);

  return {
    value: total.value,
    isCustom: false,
    bodyLabel: body.replacedBy ?? bodyArmor?.name ?? ARMOR_CLASS_TEXT.unarmored,
    bodyValue: body.value,
    dexterity:
      hasDexterity && !body.replacedBy
        ? {
            value: dexterityPart,
            isCapped: dexterityPart < modifiers.DEXTERITY,
          }
        : null,
    shield,
    ownBonus,
    featureBonus,
    effectBonus: total.value - known,
    extraAbilities,
    source: total.source ?? body.replacedBy,
  };
}

/**
 * Защиты от урона из модификаторов источников и выборов типа урона.
 * @param document - лист персонажа
 */
function getModifierDefences(document: SheetDocument): SheetDefences {
  const result: SheetDefences = {
    resistances: [],
    immunities: [],
    vulnerabilities: [],
    conditionImmunities: [],
  };

  const label = (key: string): string => DAMAGE_TYPE_INFO[key]?.label ?? key;

  for (const { modifiers, choiceAnswers } of getSourceModifiers(document)) {
    const damage = modifiers.damage;

    result.resistances.push(...(damage?.resistances ?? []).map(label));
    result.immunities.push(...(damage?.immunities ?? []).map(label));
    result.vulnerabilities.push(...(damage?.vulnerabilities ?? []).map(label));

    for (const defence of damage?.defenseChoices ?? []) {
      const field = Object.entries(DAMAGE_DEFENCE_KINDS).find(
        ([kind]) => kind === defence.kind,
      )?.[1];

      if (field) {
        result[field].push(
          ...(choiceAnswers[defence.choiceKey] ?? []).map(label),
        );
      }
    }

    if (damage?.resistanceFromChoiceKey) {
      result.resistances.push(
        ...(choiceAnswers[damage.resistanceFromChoiceKey] ?? []).map(label),
      );
    }

    result.conditionImmunities.push(
      ...(modifiers.conditionImmunities ?? []).map(
        (condition) => CONDITION_LABELS[condition] ?? condition,
      ),
    );
  }

  return result;
}

/**
 * Скорости: ходьба листа с прибавками источников, особые скорости — лучшая из
 * своей, механики («равна скорости ходьбы») и эффектов. Флаг `speed.zero`
 * обнуляет все.
 * @param document - лист персонажа
 * @param carriers - носители эффектов
 * @param armor - состояние доспеха
 * @param context - значения листа для формул
 * @param flags - флаги персонажа
 * @param penalty - снижение всех скоростей: нагрузка, тяжёлый доспех
 */
function getEffectiveSpeeds(
  document: SheetDocument,
  carriers: ReadonlyArray<EffectCarrier>,
  armor: SheetArmorState,
  context: FormulaContext,
  flags: ReadonlySet<string>,
  penalty: number,
): Record<SpeedKey, number> {
  const modifiers = getSourceModifiers(document).map(
    (entry) => entry.modifiers.speed,
  );

  const walkBase =
    document.speed
    + getSpeedBonusesTotal(document, 'walk')
    + modifiers.reduce((sum, speed) => sum + (speed?.walkBonus ?? 0), 0);

  const walk = getEffectValue(
    carriers,
    `${EFFECT_KEYS.movementPrefix}walk`,
    walkBase,
    armor,
    context,
  );

  // «Полёт равен скорости ходьбы» эффектом: `@speed.walk`
  const extraContext: FormulaContext = { ...context, speeds: { walk } };

  const extra = (key: (typeof EXTRA_SPEED_KEYS)[number]): number => {
    const fromModifiers = modifiers.reduce((best, speed) => {
      if (!speed || key === 'burrow') {
        return best;
      }

      const equalsWalk = {
        fly: speed.flyEqualsWalk,
        climb: speed.climbEqualsWalk,
        swim: speed.swimEqualsWalk,
      }[key];

      return Math.max(best, speed[key] ?? 0, equalsWalk ? walk : 0);
    }, 0);

    return getEffectValue(
      carriers,
      `${EFFECT_KEYS.movementPrefix}${key}`,
      Math.max(document.speeds[key], fromModifiers)
        + getSpeedBonusesTotal(document, key),
      armor,
      extraContext,
    );
  };

  const speeds: Record<SpeedKey, number> = {
    walk,
    fly: extra('fly'),
    climb: extra('climb'),
    swim: extra('swim'),
    burrow: extra('burrow'),
  };

  if (flags.has(SPEED_ZERO_FLAG)) {
    return { walk: 0, fly: 0, climb: 0, swim: 0, burrow: 0 };
  }

  // Снижение касается только тех скоростей, что у персонажа есть
  const slow = (value: number): number =>
    value > 0 ? Math.max(0, value - penalty) : 0;

  return {
    walk: slow(speeds.walk),
    fly: slow(speeds.fly),
    climb: slow(speeds.climb),
    swim: slow(speeds.swim),
    burrow: slow(speeds.burrow),
  };
}

/**
 * Чувства: тёмное зрение листа и чувства механики — лучшая дальность каждого,
 * затем эффекты `sense.<чувство>`.
 * @param document - лист персонажа
 * @param carriers - носители эффектов
 * @param armor - состояние доспеха
 * @param context - значения листа для формул
 */
function getEffectiveSenses(
  document: SheetDocument,
  carriers: ReadonlyArray<EffectCarrier>,
  armor: SheetArmorState,
  context: FormulaContext,
): Array<SheetSense> {
  const ranges = new Map<string, number>();

  if (document.darkvision) {
    ranges.set(DARKVISION_SENSE, document.darkvision);
  }

  for (const key of OWN_SENSE_KEYS) {
    const range = document.ownSenses[key] ?? 0;

    if (range > 0) {
      ranges.set(key, range);
    }
  }

  for (const { modifiers } of getSourceModifiers(document)) {
    for (const sense of modifiers.senses ?? []) {
      if (sense.type) {
        ranges.set(
          sense.type,
          Math.max(ranges.get(sense.type) ?? 0, sense.range),
        );
      }
    }
  }

  for (const [effectKey, senseKey] of Object.entries(SENSE_BY_EFFECT_KEY)) {
    const value = getEffectValue(
      carriers,
      `${EFFECT_KEYS.sensePrefix}${effectKey}`,
      ranges.get(senseKey) ?? 0,
      armor,
      context,
    );

    if (value > 0) {
      ranges.set(senseKey, value);
    }
  }

  return [...ranges.entries()]
    .filter(([, range]) => range > 0)
    .map(([key, range]) => ({ key, label: SENSE_LABELS[key] ?? key, range }));
}

/**
 * Прибавка к максимуму хитов от модификаторов источников: постоянная, за
 * уровни на момент взятия и за уровни после него.
 * @param document - лист персонажа
 * @param level - уровень персонажа
 */
export function getModifierHitPointsBonus(
  document: SheetDocument,
  level: number,
): number {
  return getSourceModifiers(document).reduce((sum, entry) => {
    const hitPoints = entry.modifiers.hitPoints;

    if (!hitPoints) {
      return sum;
    }

    const acquired = entry.characterLevel ?? level;

    return (
      sum
      + (hitPoints.flat ?? 0)
      + (hitPoints.perAcquisitionLevel ?? 0) * acquired
      + (hitPoints.perLevelAfterAcquisition ?? 0)
        * Math.max(0, level - acquired)
    );
  }, 0);
}

/**
 * Итоги листа с механикой, эффектами и истощением.
 * @param document - лист персонажа
 */
export function getSheetStats(document: SheetDocument): SheetStats {
  const carriers = collectEffectCarriers(document);
  const armor = getSheetArmorState(document);
  const abilities = getEffectiveAbilities(document, carriers, armor);
  const carriedWeight = getCarriedWeight(document);
  const carrying = getCarryingBreakdown(document, abilities.STRENGTH);
  const encumbrance = getEncumbrance(document, carrying, carriedWeight);
  const isArmorHeavy = isArmorTooHeavy(document, abilities.STRENGTH);

  const unproficientArmor = getUnproficientArmor(document);

  const flags = withUnproficientArmorFlags(
    withEncumbranceFlags(getEffectFlags(carriers, document), encumbrance),
    unproficientArmor.length > 0,
  );

  const effective: SheetDocument = { ...document, abilities };
  const level = getCharacterLevel(document.classes);
  const baseContext = createFormulaContext(effective, abilities);

  const proficiencyBonus = getEffectValue(
    carriers,
    EFFECT_KEYS.proficiencyBonus,
    getProficiencyBonusBase(document, abilities),
    armor,
    baseContext,
  );

  const speedContext: FormulaContext = { ...baseContext, proficiencyBonus };

  const speeds = getEffectiveSpeeds(
    document,
    carriers,
    armor,
    speedContext,
    flags,
    getCarryingSpeedPenalty(encumbrance, isArmorHeavy),
  );

  const context: FormulaContext = { ...speedContext, speeds };
  const modifiers = getSourceModifiers(document);
  const mod = (key: AbilityKey): number => getAbilityModifier(abilities[key]);

  const bonusContext: CustomBonusContext = {
    abilityModifiers: {
      STRENGTH: mod('STRENGTH'),
      DEXTERITY: mod('DEXTERITY'),
      CONSTITUTION: mod('CONSTITUTION'),
      INTELLIGENCE: mod('INTELLIGENCE'),
      WISDOM: mod('WISDOM'),
      CHARISMA: mod('CHARISMA'),
    },
    proficiencyBonus,
    level,
    classes: document.classes,
  };

  const savingThrows = Object.fromEntries(
    ABILITY_KEYS.map((key) => {
      const effectKey = ABILITY_EFFECT_KEYS[key];

      const base =
        mod(getSavingThrowAbility(document, key))
        + (document.savingThrows.includes(key) ? proficiencyBonus : 0)
        + getCustomBonusesTotal(
          document.savingThrowBonuses[key] ?? [],
          bonusContext,
        )
        + getCustomBonusesTotal(
          document.savingThrowCommonBonuses,
          bonusContext,
        );

      return [
        key,
        {
          bonus: getEffectValue(
            carriers,
            `${EFFECT_KEYS.savePrefix}${effectKey}`,
            base,
            armor,
            context,
          ),
          isAutoFail: isSavingThrowAutoFailed(flags, effectKey),
        },
      ];
    }),
  );

  const skills = Object.fromEntries(
    SKILL_KEYS.map((key) => {
      const base =
        mod(getSkillAbility(document, key))
        + getSkillProficiencyBonus(
          getSkillProficiency(document, key),
          proficiencyBonus,
        )
        + getCustomBonusesTotal(document.skillBonuses[key] ?? [], bonusContext);

      return [
        key,
        getEffectValue(
          carriers,
          `${EFFECT_KEYS.skillPrefix}${SKILL_EFFECT_KEYS[key]}`,
          base,
          armor,
          context,
        ),
      ];
    }),
  );

  const initiativeBase =
    (document.initiativeBase
      ?? mod(document.initiativeAbility ?? DEFAULT_INITIATIVE_ABILITY))
    + document.initiativeBonus
    + getCustomBonusesTotal(document.initiativeBonuses, bonusContext)
    + modifiers.reduce(
      (sum, entry) =>
        sum
        + (entry.modifiers.initiativeBonus ?? 0)
        + (entry.modifiers.initiativeProficiencyBonus ? proficiencyBonus : 0),
      0,
    );

  const effectDefences = getEffectDefences(
    flags,
    collectAppliedEffects(document),
  );

  const modifierDefences = getModifierDefences(document);

  const hitPointsMax = Math.max(
    0,
    getEffectValue(
      carriers,
      EFFECT_KEYS.hitPointsMax,
      document.health.max + getModifierHitPointsBonus(document, level),
      armor,
      context,
    ),
  );

  const spellAbility = document.spellcastingAbility;

  /**
   * Сл и атака заклинаний от характеристики с эффектами листа.
   * @param key - характеристика
   */
  const getSpellcasting = (key: AbilityKey) => ({
    saveDc: getEffectValue(
      carriers,
      EFFECT_KEYS.spellSaveDc,
      SPELL_SAVE_DC_BASE + proficiencyBonus + mod(key),
      armor,
      context,
    ),
    attack: getEffectValue(
      carriers,
      EFFECT_KEYS.spellAttack,
      proficiencyBonus + mod(key),
      armor,
      context,
    ),
  });

  const armorClass = getArmorClassBreakdown(
    effective,
    carriers,
    armor,
    context,
  );

  return {
    level,
    proficiencyBonus,
    abilities,
    bonusContext,
    armorClass: armorClass.value,
    armorClassSource: armorClass.source,
    armorClassBreakdown: armorClass,
    initiative: getEffectValue(
      carriers,
      EFFECT_KEYS.initiative,
      initiativeBase,
      armor,
      context,
    ),
    savingThrows: {
      STRENGTH: savingThrows.STRENGTH ?? { bonus: 0, isAutoFail: false },
      DEXTERITY: savingThrows.DEXTERITY ?? { bonus: 0, isAutoFail: false },
      CONSTITUTION: savingThrows.CONSTITUTION ?? {
        bonus: 0,
        isAutoFail: false,
      },
      INTELLIGENCE: savingThrows.INTELLIGENCE ?? {
        bonus: 0,
        isAutoFail: false,
      },
      WISDOM: savingThrows.WISDOM ?? { bonus: 0, isAutoFail: false },
      CHARISMA: savingThrows.CHARISMA ?? { bonus: 0, isAutoFail: false },
    },
    skills: toSkillRecord(skills),
    customSkills: Object.fromEntries(
      document.customSkills.map((skill) => [
        skill.id,
        mod(skill.ability)
          + getSkillProficiencyBonus(skill.proficiency, proficiencyBonus)
          + getCustomBonusesTotal(skill.bonuses, bonusContext),
      ]),
    ),
    passivePerception: PASSIVE_CHECK_BASE + (skills.PERCEPTION ?? 0),
    speeds,
    senses: getEffectiveSenses(document, carriers, armor, context),
    telepathy: Math.max(
      0,
      ...modifiers.map((entry) => entry.modifiers.telepathyRange ?? 0),
      getEffectValue(
        carriers,
        `${EFFECT_KEYS.sensePrefix}telepathy`,
        0,
        armor,
        context,
      ),
    ),
    defences: {
      resistances: uniq([
        ...modifierDefences.resistances,
        ...effectDefences.resistances,
      ]),
      immunities: uniq([
        ...modifierDefences.immunities,
        ...effectDefences.immunities,
      ]),
      vulnerabilities: uniq([
        ...modifierDefences.vulnerabilities,
        ...effectDefences.vulnerabilities,
      ]),
      conditionImmunities: uniq([
        ...modifierDefences.conditionImmunities,
        ...effectDefences.conditionImmunities,
      ]),
    },
    hitPointsMax,
    spellSaveDc: spellAbility
      ? getEffectValue(
          carriers,
          EFFECT_KEYS.spellSaveDc,
          SPELL_SAVE_DC_BASE + proficiencyBonus + mod(spellAbility),
          armor,
          context,
        )
      : null,
    spellAttack: spellAbility
      ? getEffectValue(
          carriers,
          EFFECT_KEYS.spellAttack,
          proficiencyBonus + mod(spellAbility),
          armor,
          context,
        )
      : null,
    spellcastingByAbility: {
      STRENGTH: getSpellcasting('STRENGTH'),
      DEXTERITY: getSpellcasting('DEXTERITY'),
      CONSTITUTION: getSpellcasting('CONSTITUTION'),
      INTELLIGENCE: getSpellcasting('INTELLIGENCE'),
      WISDOM: getSpellcasting('WISDOM'),
      CHARISMA: getSpellcasting('CHARISMA'),
    },
    weaponEffects: getWeaponEffects(document, carriers, armor, context),
    spellDamage: getEffectDamage(
      [EFFECT_KEYS.spellDamage, EFFECT_KEYS.allDamage].flatMap((key) =>
        getCarriedChanges(carriers, key, armor),
      ),
      context,
    ),
    flags,
    carriedWeight,
    carrying,
    encumbrance,
    isArmorTooHeavy: isArmorHeavy,
    unproficientArmor: unproficientArmor.map((item) => item.id),
    attunement: getAttunementBreakdown(document, mod),
  };
}

/**
 * Прибавки эффектов к атаке и урону каждого оружия: общие для рукопашного
 * или дальнобойного и свои эффекты предмета «только этим предметом».
 * @param document - лист персонажа
 * @param carriers - носители эффектов
 * @param armor - состояние доспеха
 * @param context - значения листа для формул
 */
function getWeaponEffects(
  document: SheetDocument,
  carriers: ReadonlyArray<EffectCarrier>,
  armor: SheetArmorState,
  context: FormulaContext,
): Record<string, WeaponEffects> {
  return Object.fromEntries(
    document.inventory.flatMap((item) => {
      if (!item.weapon) {
        return [];
      }

      const { isRanged } = item.weapon;

      const ownCarriers: Array<EffectCarrier> = isItemMechanicsActive(item)
        ? [
            {
              kind: 'item',
              name: item.name,
              effects: item.activeEffects,
              classId: null,
            },
          ]
        : [];

      const attack = applyCarriedChanges(
        0,
        [
          ...getCarriedChanges(
            carriers,
            isRanged ? EFFECT_KEYS.rangedAttack : EFFECT_KEYS.meleeAttack,
            armor,
          ),
          ...getCarriedChanges(ownCarriers, EFFECT_KEYS.itemAttack, armor),
        ],
        context,
      ).value;

      const damage = getEffectDamage(
        [
          ...getCarriedChanges(
            carriers,
            isRanged ? EFFECT_KEYS.rangedDamage : EFFECT_KEYS.meleeDamage,
            armor,
          ),
          ...getCarriedChanges(carriers, EFFECT_KEYS.allDamage, armor),
          ...getCarriedChanges(ownCarriers, EFFECT_KEYS.itemDamage, armor),
        ],
        context,
      );

      return [[item.id, { attack, damage }]];
    }),
  );
}

/**
 * Флаги сильной нагрузки: помеха к проверкам, спасброскам и атакам Силы,
 * Ловкости и Телосложения. Атаки помечаются целиком: оружейные атаки идут
 * от Силы или Ловкости.
 * @param flags - флаги эффектов
 * @param encumbrance - ступень нагрузки
 */
function withEncumbranceFlags(
  flags: ReadonlySet<string>,
  encumbrance: EncumbranceLevel,
): ReadonlySet<string> {
  if (encumbrance !== 'heavy') {
    return flags;
  }

  return new Set([
    ...flags,
    'attack.disadvantage',
    ...HEAVY_ENCUMBRANCE_ABILITIES.flatMap((ability) => [
      `abilityCheck.disadvantage.${ability}`,
      `save.disadvantage.${ability}`,
    ]),
  ]);
}

/**
 * Бонусы навыков записью по всем навыкам.
 * @param values - бонусы, собранные по ключам
 */
function toSkillRecord(
  values: Partial<Record<string, number>>,
): Record<SkillKey, number> {
  return {
    ACROBATICS: values.ACROBATICS ?? 0,
    ANIMAL_HANDLING: values.ANIMAL_HANDLING ?? 0,
    ARCANA: values.ARCANA ?? 0,
    ATHLETICS: values.ATHLETICS ?? 0,
    DECEPTION: values.DECEPTION ?? 0,
    HISTORY: values.HISTORY ?? 0,
    INSIGHT: values.INSIGHT ?? 0,
    INTIMIDATION: values.INTIMIDATION ?? 0,
    INVESTIGATION: values.INVESTIGATION ?? 0,
    MEDICINE: values.MEDICINE ?? 0,
    NATURE: values.NATURE ?? 0,
    PERCEPTION: values.PERCEPTION ?? 0,
    PERFORMANCE: values.PERFORMANCE ?? 0,
    PERSUASION: values.PERSUASION ?? 0,
    RELIGION: values.RELIGION ?? 0,
    SLEIGHT_OF_HAND: values.SLEIGHT_OF_HAND ?? 0,
    STEALTH: values.STEALTH ?? 0,
    SURVIVAL: values.SURVIVAL ?? 0,
  };
}
