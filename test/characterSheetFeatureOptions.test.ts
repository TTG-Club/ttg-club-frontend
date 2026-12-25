import type { SheetDocument, SheetSource } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  classMechanicsDetailSchema,
  createEmptySheetDocument,
  createSource,
  getGrownSourceIds,
  getSourceChoices,
  syncFeatureOptionChoices,
} from '~character-sheet/model';

const WARLOCK = classMechanicsDetailSchema.parse({
  traits: {
    features: [
      {
        id: 'c33',
        name: 'Таинственные воззвания',
        level: 2,
        optionLists: [
          {
            type: 'ELDRITCH_INVOCATION',
            name: 'Воззвания',
            options: [
              { name: 'Мучительный взрыв', url: '/options/agonizing_blast' },
              {
                name: 'Жажда жизни',
                url: '/options/thirsting_blade',
                level: 5,
              },
            ],
            choice: { count: 2, scaling: [{ level: 5, count: 3 }] },
          },
        ],
      },
      { id: 'c35', name: 'Увеличение характеристик', level: 4 },
    ],
  },
});

const MYSTIC = classMechanicsDetailSchema.parse({
  traits: {
    features: [
      {
        id: 'c428',
        name: 'Псионика',
        level: 1,
        optionLists: [
          {
            type: 'PSIONIC_TALANT',
            name: 'Псионические таланты',
            options: [{ name: 'Маяк', url: '/options/beacon' }],
            choice: { count: 1, scaling: [{ level: 3, count: 2 }] },
          },
          {
            type: 'BONUS_DISCIPLINES',
            name: 'Псионические дисциплины',
            options: [
              { name: 'Адаптивное тело', url: '/options/adaptive_body' },
            ],
            choice: { label: 'Выберите дисциплину', count: 1, scaling: [] },
          },
          {
            name: 'Справка без выбора',
            options: [{ name: 'Пси-очки', url: '/options/psi_points' }],
          },
        ],
      },
    ],
  },
});

/**
 * Источник умения колдуна.
 * @param mechanics - механика источника
 */
function makeSource(mechanics: SheetSource['mechanics']): SheetSource {
  return createSource({
    kind: 'classFeature',
    name: 'Таинственные воззвания',
    url: '/classes/warlock#c33',
    classId: 'warlock',
    level: 2,
    characterLevel: 2,
    mechanics,
    activeEffects: [],
  });
}

/**
 * Лист колдуна нужного уровня с источником умения.
 * @param level - уровень колдуна
 * @param source - источник умения
 */
function makeDocument(level: number, source: SheetSource): SheetDocument {
  return {
    ...createEmptySheetDocument(),
    classes: [
      {
        id: 'warlock',
        name: 'Колдун',
        url: '/classes/warlock',
        archetypeName: null,
        archetypeUrl: null,
        level,
        hitDie: 8,
        hitPointGains: [],
        spellcastingAbility: null,
      },
    ],
    sources: [source],
  };
}

describe('варианты умения в листе', () => {
  it('варианты становятся выбором особенности класса', () => {
    const feature = WARLOCK.traits?.features[0];
    const choice = feature?.mechanics?.choices?.[0];

    expect(choice).toMatchObject({
      key: 'featureOptions:c33',
      type: 'OPTION',
      label: 'Воззвания',
      count: 2,
    });

    expect(choice?.options?.map((option) => option.value)).toEqual([
      '/options/agonizing_blast',
      '/options/thirsting_blade',
    ]);

    expect(WARLOCK.traits?.features[1]?.mechanics ?? null).toBeNull();
  });

  it('количество растёт, варианты открываются со своего уровня', () => {
    const source = makeSource(WARLOCK.traits?.features[0]?.mechanics ?? null);

    const [second] = getSourceChoices(source, 2);
    const [fifth] = getSourceChoices(source, 5);

    expect(second?.kind).toBe('option');
    expect(second?.count).toBe(2);

    expect(second?.options.map((option) => option.label)).toEqual([
      'Мучительный взрыв',
    ]);

    expect(fifth?.count).toBe(3);
    expect(fifth?.options).toHaveLength(2);
  });

  it('повышение уровня находит взятые раньше умения с выросшим выбором', () => {
    const source = makeSource(WARLOCK.traits?.features[0]?.mechanics ?? null);
    const plain = { ...makeSource(null), id: 'plain' };

    const atLevel = (level: number): SheetDocument => ({
      ...makeDocument(level, source),
      sources: [source, plain],
    });

    expect(getGrownSourceIds(atLevel(4), atLevel(5))).toEqual([source.id]);
    expect(getGrownSourceIds(atLevel(5), atLevel(6))).toEqual([]);

    // Умение, взятое самим повышением, показывает уже список новых умений
    expect(
      getGrownSourceIds({ ...atLevel(1), sources: [plain] }, atLevel(2)),
    ).toEqual([]);
  });

  it('старый лист получает выбор, повторная досинхронизация ничего не меняет', () => {
    const document = makeDocument(3, makeSource(null));

    const getDetail = (url: string | null) =>
      url === '/classes/warlock' ? WARLOCK : undefined;

    const synced = syncFeatureOptionChoices(document, getDetail);

    expect(synced?.sources[0]?.mechanics?.choices?.[0]?.key).toBe(
      'featureOptions:c33',
    );

    expect(
      synced ? syncFeatureOptionChoices(synced, getDetail) : 'none',
    ).toBeNull();
  });

  it('каждый список с выбором — отдельный выбор умения', () => {
    const choices = MYSTIC.traits?.features[0]?.mechanics?.choices ?? [];

    expect(choices.map((choice) => [choice.key, choice.label])).toEqual([
      ['featureOptions:c428', 'Псионические таланты'],
      ['featureOptions:c428:BONUS_DISCIPLINES', 'Выберите дисциплину'],
    ]);
  });

  it('старый лист получает выборы из всех списков', () => {
    const source = createSource({
      kind: 'classFeature',
      name: 'Псионика',
      url: '/classes/mystic#c428',
      classId: 'mystic',
      level: 1,
      characterLevel: 1,
      mechanics: null,
      activeEffects: [],
    });

    const document: SheetDocument = {
      ...makeDocument(1, source),
      classes: [
        {
          id: 'mystic',
          name: 'Мистик',
          url: '/classes/mystic',
          archetypeName: null,
          archetypeUrl: null,
          level: 1,
          hitDie: 8,
          hitPointGains: [],
          spellcastingAbility: null,
        },
      ],
    };

    const getDetail = (url: string | null) =>
      url === '/classes/mystic' ? MYSTIC : undefined;

    const synced = syncFeatureOptionChoices(document, getDetail);

    expect(
      synced?.sources[0]?.mechanics?.choices?.map((choice) => choice.key),
    ).toEqual(['featureOptions:c428', 'featureOptions:c428:BONUS_DISCIPLINES']);

    expect(
      synced ? syncFeatureOptionChoices(synced, getDetail) : 'none',
    ).toBeNull();
  });

  it('без вариантов в карточке лист не меняется', () => {
    const document = makeDocument(3, makeSource(null));

    expect(syncFeatureOptionChoices(document, () => undefined)).toBeNull();
  });
});
