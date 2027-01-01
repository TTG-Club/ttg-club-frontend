import type { SheetDocument, SheetSource } from './schema';
import type {
  ClassFeatureEntry,
  HitPointsGainMode,
  LevelUpRailItem,
  LevelUpView,
} from './types';

import { isEqual } from 'es-toolkit';

import {
  getChoiceAnswers,
  getPendingChoices,
  getSourceChoices,
  getSourceLevel,
  isRepeatableValue,
  withoutValues,
} from './choices';
import {
  ABILITY_IMPROVEMENT_KEY,
  ABILITY_IMPROVEMENT_LIMIT,
  ABILITY_IMPROVEMENT_POINTS,
  ABILITY_KEYS,
  LEVEL_UP_TEXT,
} from './constants';
import { getHitPointGain, removeClassLevel } from './levelUp';
import { answerSourceChoice } from './loaders';
import {
  addSources,
  createSource,
  findSource,
  getSourceTree,
  removeSources,
  setSourceAnswers,
} from './sources';
import { getSheetStats } from './stats';
import { getAbilityModifier } from './utils';

/*
 * Шаги мастера уровней: у каждого свой черновик листа. Правка шага меняет
 * основу следующих, поэтому они собираются заново, а сделанные на них выборы
 * переносятся отсюда.
 */

/** Шаг мастера: один уровень класса (у нового основного класса — несколько). */
export interface LevelUpStep {
  /** Класс листа, которому шаг добавляет уровень. */
  classId: string;
  className: string;
  /** Уровень класса до шага; 0 — класс новый. */
  fromLevel: number;
  /** Уровень класса после шага. */
  classLevel: number;
  hitDie: number;
  /** Класс берётся основным: владения первого класса и максимум кости. */
  isPrimary: boolean;
  hitPointsMode: HitPointsGainMode;
  roll: number | null;
  subclass: { name: string; url: string } | null;
  /** На шаге выбирают подкласс. */
  isSubclassStep: boolean;
  /** Документ до шага и после него: выборы шага правят `after`. */
  before: SheetDocument;
  after: SheetDocument;
  /** Умения уровня с описаниями, без «Увеличения характеристик». */
  features: Array<ClassFeatureEntry>;
  /** Источники, добавленные шагом, кроме «Увеличения характеристик». */
  sourceIds: Array<string>;
  /** Взятые раньше источники, у которых на этом уровне вырос выбор. */
  grownSourceIds: Array<string>;
  /** Источники «Увеличения характеристик» или взятых вместо него черт. */
  improvementSourceIds: Array<string>;
  hitPointGain: number;
  /** Сколько заговоров и заклинаний класс узнаёт на этом уровне. */
  spellGrowth: { cantrips: number; spells: number; maxLevel: number };
}

/**
 * Лист с пониженными уровнями классов: повышение считается уже от него.
 * @param document - лист персонажа
 * @param levels - нужный уровень по идентификатору класса
 */
export function lowerClassLevels(
  document: SheetDocument,
  levels: Readonly<Record<string, number>>,
): SheetDocument {
  return document.classes.reduce((result, sheetClass) => {
    const target = Math.max(1, levels[sheetClass.id] ?? sheetClass.level);

    let next = result;

    for (let level = sheetClass.level; level > target; level -= 1) {
      next = removeClassLevel(next, sheetClass.id);
    }

    return next;
  }, document);
}

/**
 * Меняет способ прироста хитов шага, не трогая сделанных выборов.
 * @param step - шаг мастера
 * @param mode - способ прироста
 * @param roll - результат броска кости
 */
export function changeStepHitPoints(
  step: LevelUpStep,
  mode: HitPointsGainMode,
  roll: number | null,
): LevelUpStep {
  const hitPointGain = getHitPointGain(
    mode,
    step.hitDie,
    getAbilityModifier(getSheetStats(step.before).abilities.CONSTITUTION),
    roll,
    step.before.classes.length === 0,
  );

  const delta = hitPointGain - step.hitPointGain;

  return {
    ...step,
    hitPointsMode: mode,
    roll,
    hitPointGain,
    after: {
      ...step.after,
      classes: step.after.classes.map((sheetClass) =>
        sheetClass.id === step.classId
          ? {
              ...sheetClass,
              hitPointGains: sheetClass.hitPointGains.map((gain, index) =>
                index === step.classLevel - 1 ? hitPointGain : gain,
              ),
            }
          : sheetClass,
      ),
      health: {
        ...step.after.health,
        max: step.after.health.max + delta,
        current: step.after.health.current + delta,
      },
    },
  };
}

/**
 * Характеристики без прибавок этого «Увеличения характеристик» и сколько
 * очков в них ещё можно вложить.
 * @param document - черновик листа
 * @param sourceId - источник увеличения
 */
export function getImprovementBase(
  document: SheetDocument,
  sourceId: string,
): { scores: Record<(typeof ABILITY_KEYS)[number], number>; points: number } {
  const scores = getSheetStats(
    setSourceAnswers(document, sourceId, ABILITY_IMPROVEMENT_KEY, []),
  ).abilities;

  const room = ABILITY_KEYS.reduce(
    (sum, key) => sum + Math.max(0, ABILITY_IMPROVEMENT_LIMIT - scores[key]),
    0,
  );

  return { scores, points: Math.min(ABILITY_IMPROVEMENT_POINTS, room) };
}

/**
 * Сколько выборов не сделано у источников вместе с вложенными.
 * @param document - черновик листа
 * @param sourceIds - источники
 */
function countPendingChoices(
  document: SheetDocument,
  sourceIds: ReadonlyArray<string>,
): number {
  const ids = new Set(sourceIds.flatMap((id) => getSourceTree(document, id)));

  const pending = getPendingChoices(document).filter(({ source }) =>
    ids.has(source.id),
  );

  return pending.length;
}

/**
 * Несделанное на шаге: бросок хитов, подкласс и выборы умений.
 * @param step - шаг мастера
 */
export function getStepPendingCount(step: LevelUpStep): number {
  return (
    (step.hitPointsMode === 'roll' && step.roll === null ? 1 : 0)
    + (step.isSubclassStep && !step.subclass ? 1 : 0)
    + countPendingChoices(step.after, [
      ...step.sourceIds,
      ...step.grownSourceIds,
    ])
  );
}

/**
 * Несделанное в повышениях характеристик шага.
 * @param step - шаг мастера
 */
export function getImprovementPendingCount(step: LevelUpStep): number {
  return step.improvementSourceIds.filter((id) => {
    const source = findSource(step.after, id);

    if (source?.kind !== 'asi') {
      return countPendingChoices(step.after, [id]) > 0;
    }

    return (
      (source.choiceAnswers[ABILITY_IMPROVEMENT_KEY]?.length ?? 0)
      < getImprovementBase(step.after, id).points
    );
  }).length;
}

/**
 * Экраны мастера: уровень, а за ним своим экраном — повышение характеристик.
 * @param steps - шаги мастера
 */
export function getLevelUpViews(
  steps: ReadonlyArray<LevelUpStep>,
): Array<LevelUpView> {
  return steps.flatMap((step, stepIndex) => {
    const title = `${step.className} · ${step.classLevel} ${LEVEL_UP_TEXT.levelWord}`;

    const level: LevelUpView = {
      kind: 'level',
      stepIndex,
      title,
      subtitle: [
        LEVEL_UP_TEXT.hitPointsShort,
        ...(step.isSubclassStep ? [LEVEL_UP_TEXT.subclass.toLowerCase()] : []),
        ...step.features.map((feature) => feature.name),
      ].join(' · '),
      pending: getStepPendingCount(step),
    };

    return step.improvementSourceIds.length
      ? [
          level,
          {
            kind: 'improvement',
            stepIndex,
            title: LEVEL_UP_TEXT.abilityImprovement,
            subtitle: title,
            pending: getImprovementPendingCount(step),
          },
        ]
      : [level];
  });
}

/**
 * Пункты рельсы: «Уровень и опыт», затем экраны мастера. Назад по рельсе
 * ходят свободно, вперёд ведёт «Далее».
 * @param views - экраны мастера; пусто — шаги ещё не собраны
 * @param upcoming - подписи набранных уровней, пока шагов нет
 * @param current - номер открытого экрана, 0 — «Уровень и опыт»
 */
export function getLevelUpRailItems(
  views: ReadonlyArray<LevelUpView>,
  upcoming: ReadonlyArray<string>,
  current: number,
): Array<LevelUpRailItem> {
  /**
   * Состояние пункта относительно открытого.
   * @param value - номер пункта
   */
  function getState(value: number): LevelUpRailItem['state'] {
    if (value === current) {
      return 'current';
    }

    return value < current ? 'done' : 'upcoming';
  }

  const rows = views.length
    ? views.map((view) => ({
        title: view.title,
        subtitle: view.subtitle,
        pending: view.pending,
        isNested: view.kind === 'improvement',
      }))
    : upcoming.map((title) => ({
        title,
        subtitle: '',
        pending: 0,
        isNested: false,
      }));

  return [
    {
      title: LEVEL_UP_TEXT.progressStep,
      subtitle: LEVEL_UP_TEXT.progressStepSubtitle,
      pending: 0,
      isNested: false,
    },
    ...rows,
  ].map((row, value) => ({
    ...row,
    value,
    state: getState(value),
    isReachable: value <= current,
  }));
}

/**
 * Заменяет «Увеличение характеристик» чертой.
 * @param step - шаг мастера
 * @param sourceId - источник увеличения или прежней черты
 * @param next - черта или само увеличение, если от черты отказались
 */
export function replaceStepImprovement(
  step: LevelUpStep,
  sourceId: string,
  next: SheetSource,
): LevelUpStep {
  return {
    ...step,
    after: addSources(removeSources(step.after, [sourceId]), [next]),
    improvementSourceIds: step.improvementSourceIds.map((id) =>
      id === sourceId ? next.id : id,
    ),
  };
}

/**
 * Тот же источник в другом черновике: по идентификатору, иначе по записи
 * справочника — заново собранный шаг заводит источники с новыми номерами.
 * @param document - черновик, где ищут
 * @param source - источник прежнего черновика
 * @param parentId - источник-родитель в новом черновике
 * @param matchedIds - уже сопоставленные источники: у двух копий одного
 *   варианта все прочие признаки совпадают
 */
function findCounterpart(
  document: SheetDocument,
  source: SheetSource,
  parentId: string | null,
  matchedIds: ReadonlySet<string> = new Set(),
): SheetSource | undefined {
  return (
    findSource(document, source.id)
    ?? document.sources.find(
      (candidate) =>
        !matchedIds.has(candidate.id)
        && candidate.kind === source.kind
        && candidate.classId === source.classId
        && candidate.url === source.url
        && candidate.name === source.name
        && candidate.level === source.level
        && (candidate.parentId ?? null) === parentId,
    )
  );
}

/**
 * Переносит на источник ответы, сделанные на прежнем шаге, затем — ответы
 * источников, появившихся из них. Ответы, которых шаг не менял, остаются
 * такими, какими их сделали предыдущие шаги.
 * @param previous - шаг до пересборки
 * @param document - новый черновик
 * @param source - источник прежнего черновика
 * @param targetId - он же в новом черновике
 */
async function replaySource(
  previous: LevelUpStep,
  document: SheetDocument,
  source: SheetSource,
  targetId: string,
): Promise<SheetDocument> {
  const initial = findSource(previous.before, source.id);
  const handled = new Set<string>();

  let result = document;

  // Ответ может открыть следующий выбор, поэтому список читается заново
  for (;;) {
    const target = findSource(result, targetId);

    const choice = target
      ? getSourceChoices(target, getSourceLevel(result, target)).find(
          (candidate) => !handled.has(candidate.key),
        )
      : undefined;

    if (!target || !choice) {
      break;
    }

    handled.add(choice.key);

    const before = initial ? getChoiceAnswers(initial, choice) : [];
    const made = getChoiceAnswers(source, choice);

    if (isEqual(before, made)) {
      continue;
    }

    const present = getChoiceAnswers(target, choice);

    const values = [
      ...withoutValues(present, withoutValues(before, made)),
      ...withoutValues(made, before).filter(
        (value) => !present.includes(value) || isRepeatableValue(choice, value),
      ),
    ].slice(0, choice.count);

    result = await answerSourceChoice(result, targetId, choice, values, {});
  }

  const matchedIds = new Set<string>();

  for (const child of previous.after.sources) {
    if (child.parentId !== source.id) {
      continue;
    }

    const counterpart = findCounterpart(result, child, targetId, matchedIds);

    if (counterpart) {
      matchedIds.add(counterpart.id);
      result = await replaySource(previous, result, child, counterpart.id);
    }
  }

  return result;
}

/**
 * Переносит сделанное на шаге в заново собранный шаг: выборы умений, черты
 * вместо повышения характеристик, прибавки и добавленные заклинания.
 * @param previous - шаг до пересборки
 * @param fresh - шаг, собранный заново
 */
export async function replayStep(
  previous: LevelUpStep,
  fresh: LevelUpStep,
): Promise<LevelUpStep> {
  let step = fresh;

  for (const [index, id] of previous.improvementSourceIds.entries()) {
    const made = findSource(previous.after, id);
    const targetId = step.improvementSourceIds[index];

    if (!made || !targetId) {
      continue;
    }

    if (made.kind === 'asi') {
      step = {
        ...step,
        after: setSourceAnswers(
          step.after,
          targetId,
          ABILITY_IMPROVEMENT_KEY,
          made.choiceAnswers[ABILITY_IMPROVEMENT_KEY] ?? [],
        ),
      };
    } else {
      step = replaceStepImprovement(
        step,
        targetId,
        createSource({ ...made, choiceAnswers: {} }),
      );
    }
  }

  let after = step.after;

  for (const source of previous.after.sources) {
    if (source.parentId || source.kind === 'asi') {
      continue;
    }

    const counterpart = findCounterpart(after, source, null);

    if (counterpart) {
      after = await replaySource(previous, after, source, counterpart.id);
    }
  }

  const known = new Set(previous.before.spells.map((spell) => spell.id));

  // Заклинания, добавленные на шаге из справочника, источника не имеют
  const spells = previous.after.spells.filter(
    (spell) =>
      !known.has(spell.id)
      && !spell.sourceId
      && !after.spells.some((present) => present.url === spell.url),
  );

  return { ...step, after: { ...after, spells: [...after.spells, ...spells] } };
}
