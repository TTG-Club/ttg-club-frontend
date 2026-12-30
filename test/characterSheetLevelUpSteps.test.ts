import type {
  CustomClassPayload,
  LevelUpStep,
  SheetClass,
  SheetDocument,
  SheetSource,
} from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  applyLevelUpStep,
  catalogMechanicsSchema,
  changeStepHitPoints,
  createEmptySheetDocument,
  createSource,
  findSource,
  getAbilityScoreMinimum,
  getImprovementBase,
  getImprovementPendingCount,
  getLevelUpRailItems,
  getLevelUpViews,
  getStepPendingCount,
  lowerClassLevels,
  replaceStepImprovement,
  replaceWithCustomClass,
  replayStep,
  setSourceAnswers,
} from '~character-sheet/model';

const FIGHTER: SheetClass = {
  id: 'fighter',
  name: 'Воин',
  url: '/classes/fighter',
  archetypeName: null,
  archetypeUrl: null,
  level: 1,
  hitDie: 10,
  hitPointGains: [10],
  spellcastingAbility: null,
};

const CUSTOM_CLASS: CustomClassPayload = {
  name: 'Свой',
  subclassName: '',
  hitDie: 6,
  savingThrows: ['WISDOM'],
  skills: [],
  spellcastingAbility: null,
  features: [],
};

/**
 * Лист с воином заданного уровня.
 * @param level - уровень воина
 */
function makeDocument(level = 1): SheetDocument {
  const hitPointGains = Array.from({ length: level }, (_, index) =>
    index ? 6 : 10,
  );

  const max = hitPointGains.reduce((sum, gain) => sum + gain, 0);

  return {
    ...createEmptySheetDocument(),
    classes: [{ ...FIGHTER, level, hitPointGains }],
    health: { max, current: max, temporary: 0 },
  };
}

/** Умение с выбором двух навыков из трёх. */
function makeFeature(): SheetSource {
  return createSource({
    kind: 'classFeature',
    name: 'Навыки',
    url: '/classes/fighter#skills',
    classId: FIGHTER.id,
    level: 2,
    mechanics: catalogMechanicsSchema.parse({
      choices: [
        {
          key: 'skills',
          type: 'SKILL',
          count: 2,
          options: [
            { value: 'ATHLETICS' },
            { value: 'STEALTH' },
            { value: 'SURVIVAL' },
          ],
        },
      ],
    }),
  });
}

/**
 * Шаг мастера: второй уровень воина с выбором навыков и увеличением
 * характеристик. Источники каждый раз новые, как при сборке мастером.
 * @param before - лист до шага
 */
function makeStep(before = makeDocument()): LevelUpStep {
  const feature = makeFeature();

  const improvement = createSource({
    kind: 'asi',
    name: 'Увеличение характеристик',
    classId: FIGHTER.id,
    level: 2,
  });

  return {
    classId: FIGHTER.id,
    className: FIGHTER.name,
    fromLevel: 1,
    classLevel: 2,
    hitDie: 10,
    isPrimary: false,
    hitPointsMode: 'average',
    roll: null,
    subclass: null,
    isSubclassStep: false,
    before,
    after: applyLevelUpStep(before, {
      classId: FIGHTER.id,
      newClass: null,
      classLevel: 2,
      hitPointGain: 6,
      subclass: null,
      sources: [feature, improvement],
    }),
    features: [],
    sourceIds: [feature.id],
    grownSourceIds: [],
    improvementSourceIds: [improvement.id],
    hitPointGain: 6,
    spellGrowth: { cantrips: 0, spells: 0, maxLevel: 0 },
  };
}

/**
 * Шаг с ответами на выбор навыков и увеличение характеристик.
 * @param step - шаг мастера
 */
function answerStep(step: LevelUpStep): LevelUpStep {
  const withSkills = setSourceAnswers(
    step.after,
    step.sourceIds[0] ?? '',
    'skills',
    ['ATHLETICS', 'STEALTH'],
  );

  return {
    ...step,
    after: setSourceAnswers(
      withSkills,
      step.improvementSourceIds[0] ?? '',
      'asi',
      ['STRENGTH', 'STRENGTH'],
    ),
  };
}

describe('мастер уровней: шаги', () => {
  it('способ прироста хитов меняет хиты и не трогает сделанные выборы', () => {
    const step = answerStep(makeStep());
    const changed = changeStepHitPoints(step, 'max', null);

    expect(changed.hitPointGain).toBe(10);
    expect(changed.after.health).toMatchObject({ max: 20, current: 20 });
    expect(changed.after.classes[0]?.hitPointGains).toEqual([10, 10]);
    expect(changed.after.sources).toEqual(step.after.sources);
    expect(changeStepHitPoints(changed, 'roll', 1).after.health.max).toBe(11);
  });

  it('считает несделанное отдельно для уровня и для характеристик', () => {
    const step = makeStep();

    expect(getStepPendingCount(step)).toBe(1);
    expect(getImprovementPendingCount(step)).toBe(1);

    const answered = answerStep(step);

    expect(getStepPendingCount(answered)).toBe(0);
    expect(getImprovementPendingCount(answered)).toBe(0);

    expect(
      getStepPendingCount(changeStepHitPoints(answered, 'roll', null)),
    ).toBe(1);

    expect(getStepPendingCount({ ...answered, isSubclassStep: true })).toBe(1);
  });

  it('очков увеличения не больше, чем осталось до предела', () => {
    const step = answerStep(makeStep());
    const id = step.improvementSourceIds[0] ?? '';

    expect(getImprovementBase(step.after, id)).toMatchObject({
      points: 2,
      scores: { STRENGTH: 10 },
    });

    const capped = makeStep({
      ...makeDocument(),
      abilities: {
        STRENGTH: 19,
        DEXTERITY: 20,
        CONSTITUTION: 20,
        INTELLIGENCE: 20,
        WISDOM: 20,
        CHARISMA: 20,
      },
    });

    expect(
      getImprovementBase(capped.after, capped.improvementSourceIds[0] ?? '')
        .points,
    ).toBe(1);
  });

  it('рельса: характеристики вложены в уровень, вперёд не пускает', () => {
    const views = getLevelUpViews([makeStep()]);

    expect(views.map((view) => view.kind)).toEqual(['level', 'improvement']);

    const items = getLevelUpRailItems(views, [], 1);

    expect(items.map((item) => item.state)).toEqual([
      'done',
      'current',
      'upcoming',
    ]);

    expect(items.map((item) => item.isReachable)).toEqual([true, true, false]);
    expect(items[2]?.isNested).toBe(true);

    expect(
      getLevelUpRailItems([], ['Воин · 2 уровень'], 0).map(
        (item) => item.title,
      ),
    ).toEqual(['Уровень и опыт', 'Воин · 2 уровень']);
  });

  it('пересобранный шаг сохраняет выборы, прибавки и правки прежних шагов', async () => {
    const step = answerStep(makeStep());
    const before = { ...makeDocument(), inspiration: true };
    const replayed = await replayStep(step, makeStep(before));
    const id = replayed.sourceIds[0] ?? '';

    expect(id).not.toBe(step.sourceIds[0]);
    expect(replayed.after.inspiration).toBe(true);
    expect(replayed.after.abilities.STRENGTH).toBe(12);

    expect(findSource(replayed.after, id)?.choiceAnswers.skills).toEqual([
      'ATHLETICS',
      'STEALTH',
    ]);
  });

  it('пересобранный шаг сохраняет черту, взятую вместо характеристик', async () => {
    const step = makeStep();

    const feat = createSource({
      kind: 'feat',
      name: 'Атлет',
      url: '/feats/athlete',
      classId: FIGHTER.id,
      level: 2,
    });

    const replayed = await replayStep(
      replaceStepImprovement(step, step.improvementSourceIds[0] ?? '', feat),
      makeStep(),
    );

    expect(
      findSource(replayed.after, replayed.improvementSourceIds[0] ?? '')?.name,
    ).toBe('Атлет');

    expect(replayed.after.sources.some((source) => source.kind === 'asi')).toBe(
      false,
    );
  });

  it('понижение снимает хиты уровней и не опускает класс ниже первого', () => {
    const document = makeDocument(4);

    expect(lowerClassLevels(document, {})).toBe(document);

    const lowered = lowerClassLevels(document, { [FIGHTER.id]: 2 });

    expect(lowered.classes[0]?.level).toBe(2);
    expect(lowered.health.max).toBe(16);

    expect(
      lowerClassLevels(document, { [FIGHTER.id]: 0 }).classes[0]?.level,
    ).toBe(1);
  });

  it('свой класс встаёт на место основного на том же уровне', () => {
    const document = makeDocument(3);

    const replaced = replaceWithCustomClass(
      {
        ...document,
        classes: [
          ...document.classes,
          { ...FIGHTER, id: 'monk', name: 'Монах', url: '/classes/monk' },
        ],
      },
      FIGHTER.id,
      CUSTOM_CLASS,
    );

    expect(
      replaced.classes.map((sheetClass) => [sheetClass.name, sheetClass.level]),
    ).toEqual([
      ['Свой', 3],
      ['Монах', 1],
    ]);

    expect(replaced.savingThrows).toEqual(['WISDOM']);
    expect(replaced.classes[0]?.hitPointGains).toEqual([6, 4, 4]);
  });
});

describe('нижний предел характеристики', () => {
  it('единица и прибавки расы и черт', () => {
    const document = makeDocument();

    expect(getAbilityScoreMinimum(document, 'STRENGTH')).toBe(1);

    const withBonuses = {
      ...document,
      sources: [
        {
          ...createSource({ kind: 'race', name: 'Дварф' }),
          abilityIncreases: { STRENGTH: 2, DEXTERITY: -2 },
        },
        {
          ...createSource({ kind: 'feat', name: 'Атлет' }),
          abilityIncreases: { STRENGTH: 1 },
        },
      ],
    };

    expect(getAbilityScoreMinimum(withBonuses, 'STRENGTH')).toBe(4);
    expect(getAbilityScoreMinimum(withBonuses, 'DEXTERITY')).toBe(1);
    expect(getAbilityScoreMinimum(withBonuses, 'WISDOM')).toBe(1);
  });
});
