import type {
  LevelUpStep,
  SheetClass,
  SheetDocument,
} from '~character-sheet/model';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerSourceChoice,
  classMechanicsDetailSchema,
  createEmptySheetDocument,
  createSource,
  getChoiceContext,
  getPendingChoices,
  getSourceChoices,
  getStaticChoiceOptions,
  replayStep,
  setSourceAnswers,
  withoutValues,
} from '~character-sheet/model';

const COPY_URL = '/options/replicate_magic_item';
const WEAPON_URL = '/options/enhanced_weapon';

const { fetchCatalogRaw } = vi.hoisted(() => ({ fetchCatalogRaw: vi.fn() }));

vi.mock('../app/features/character-sheet/model/api', async (original) => ({
  ...(await original<object>()),
  fetchCatalogRaw,
}));

const ARTIFICER_DETAIL = classMechanicsDetailSchema.parse({
  traits: {
    features: [
      {
        id: 'c264',
        name: 'Инфузирование предметов',
        level: 2,
        optionLists: [
          {
            type: 'ARTIFICER_INFUSION',
            options: [
              {
                name: 'Копия магического предмета',
                url: COPY_URL,
                repeatable: true,
              },
              { name: 'Улучшенное оружие', url: WEAPON_URL, repeatable: false },
            ],
            choice: { count: 4 },
          },
        ],
      },
    ],
  },
});

const ARTIFICER: SheetClass = {
  id: 'artificer',
  name: 'Изобретатель',
  url: '/classes/artificer',
  archetypeName: null,
  archetypeUrl: null,
  level: 2,
  hitDie: 8,
  hitPointGains: [8, 5],
  spellcastingAbility: 'INTELLIGENCE',
};

const FEATURE = createSource({
  kind: 'classFeature',
  name: 'Инфузирование предметов',
  url: '/classes/artificer#c264',
  classId: ARTIFICER.id,
  level: 2,
  characterLevel: 2,
  mechanics: ARTIFICER_DETAIL.traits?.features[0]?.mechanics ?? null,
  activeEffects: [],
});

/** Лист изобретателя 2 уровня с умением инфузий. */
function makeDocument(): SheetDocument {
  return {
    ...createEmptySheetDocument(),
    classes: [ARTIFICER],
    sources: [FEATURE],
  };
}

/**
 * Отвечает на выбор инфузий.
 * @param document - лист
 * @param values - адреса инфузий, с повторами
 */
function chooseInfusions(
  document: SheetDocument,
  values: Array<string>,
): Promise<SheetDocument> {
  const [choice] = getSourceChoices(FEATURE, 2);

  return choice
    ? answerSourceChoice(document, FEATURE.id, choice, values, {})
    : Promise.resolve(document);
}

/**
 * Копии магического предмета на листе.
 * @param document - лист
 */
function getCopies(document: SheetDocument) {
  return document.sources.filter(({ url }) => url === COPY_URL);
}

describe('повторяемые варианты умения', () => {
  beforeEach(() => {
    fetchCatalogRaw.mockImplementation((url: string) =>
      Promise.resolve({
        name: {
          rus: url === COPY_URL ? 'Копия магического предмета' : 'Оружие',
          eng: url,
        },
        url,
        mechanics:
          url === COPY_URL
            ? {
                choices: [
                  {
                    key: 'replicated-item',
                    type: 'OPTION',
                    label: 'Магический предмет',
                    options: [
                      { value: 'bag-of-holding', name: 'Сумка хранения' },
                      { value: 'common', name: 'Обычный магический предмет' },
                    ],
                  },
                ],
              }
            : null,
      }),
    );
  });

  it('пометка повторяемого доходит до выбора листа', () => {
    const [choice] = getSourceChoices(FEATURE, 2);

    expect(
      choice?.options.map(({ value, repeatable }) => [value, repeatable]),
    ).toEqual([
      [COPY_URL, true],
      [WEAPON_URL, undefined],
    ]);
  });

  it('каждая копия — своя запись со своим вопросом о предмете', async () => {
    const chosen = await chooseInfusions(makeDocument(), [
      COPY_URL,
      COPY_URL,
      WEAPON_URL,
    ]);

    const [first, second, ...rest] = getCopies(chosen);

    expect(rest).toHaveLength(0);
    expect(first?.id).not.toBe(second?.id);

    expect(getPendingChoices(chosen).map(({ missing }) => missing)).toEqual([
      1, 1, 1,
    ]);
  });

  it('добавление копии не трогает уже взятую, снятие убирает незаполненную', async () => {
    const one = await chooseInfusions(makeDocument(), [COPY_URL]);
    const two = await chooseInfusions(one, [COPY_URL, COPY_URL]);
    const [first, second] = getCopies(two);

    expect(first?.id).toBe(getCopies(one)[0]?.id);

    const named = setSourceAnswers(two, second?.id ?? '', 'replicated-item', [
      'bag-of-holding',
    ]);

    const left = getCopies(await chooseInfusions(named, [COPY_URL]));

    expect(left.map(({ id }) => id)).toEqual([second?.id]);
    expect(getCopies(await chooseInfusions(named, []))).toHaveLength(0);
  });

  it('обе копии вправе быть обычным магическим предметом', async () => {
    const two = await chooseInfusions(makeDocument(), [COPY_URL, COPY_URL]);
    const [first, second] = getCopies(two);

    const named = setSourceAnswers(two, first?.id ?? '', 'replicated-item', [
      'common',
    ]);

    const [choice] = second ? getSourceChoices(second, 2) : [];

    const options =
      second && choice
        ? getStaticChoiceOptions(
            choice,
            getChoiceContext(named, second, choice),
          )
        : null;

    expect(options?.map(({ disabled }) => Boolean(disabled))).toEqual([
      false,
      false,
    ]);
  });

  it('пересобранный шаг мастера сохраняет обе копии и их предметы', async () => {
    const two = await chooseInfusions(makeDocument(), [COPY_URL, COPY_URL]);

    const after = getCopies(two).reduce(
      (document, { id }, index) =>
        setSourceAnswers(document, id, 'replicated-item', [
          index ? 'common' : 'bag-of-holding',
        ]),
      two,
    );

    const step: LevelUpStep = {
      classId: ARTIFICER.id,
      className: ARTIFICER.name,
      fromLevel: 1,
      classLevel: 2,
      hitDie: ARTIFICER.hitDie,
      isPrimary: false,
      hitPointsMode: 'average',
      roll: null,
      subclass: null,
      isSubclassStep: false,
      before: { ...makeDocument(), sources: [] },
      after,
      features: [],
      sourceIds: [FEATURE.id],
      grownSourceIds: [],
      improvementSourceIds: [],
      hitPointGain: 5,
      spellGrowth: { cantrips: 0, spells: 0, maxLevel: 0 },
    };

    const fresh = { ...FEATURE, id: 'fresh' };

    const replayed = await replayStep(step, {
      ...step,
      after: { ...makeDocument(), sources: [fresh] },
      sourceIds: [fresh.id],
    });

    expect(
      getCopies(replayed.after).map(({ choiceAnswers }) =>
        Object.values(choiceAnswers).flat(),
      ),
    ).toEqual([['bag-of-holding'], ['common']]);
  });

  it('разница ответов снимает по одной копии', () => {
    expect(withoutValues(['a', 'b', 'a'], ['a'])).toEqual(['b', 'a']);
    expect(withoutValues(['a'], ['a', 'a', 'b'])).toEqual([]);
  });
});
