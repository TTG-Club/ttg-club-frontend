import type { SheetChoice, SheetDocument } from '~character-sheet/model';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addSources,
  answerSourceChoice,
  catalogMechanicsSchema,
  createEmptySheetDocument,
  createSheetSpell,
  createSource,
  getChoiceContext,
  getSearchedChoiceKinds,
  getSourceChoices,
  getStaticChoiceOptions,
} from '~character-sheet/model';

const SOURCE_ID = 'feature';

/**
 * Лист с одним источником и заклинаниями в книге.
 * @param choice - выбор источника
 */
function makeDocument(choice: Record<string, unknown>): SheetDocument {
  const source = {
    ...createSource({
      kind: 'feat',
      name: 'Умение',
      url: '/feats/test',
      characterLevel: 20,
      mechanics: catalogMechanicsSchema.parse({ choices: [choice] }),
      activeEffects: [],
    }),
    id: SOURCE_ID,
  };

  return addSources(
    {
      ...createEmptySheetDocument(),
      spells: [
        {
          ...createSheetSpell('Огненный шар', '/spells/fireball'),
          level: 3,
        },
        { ...createSheetSpell('Полёт', '/spells/fly'), level: 3 },
        { ...createSheetSpell('Щит', '/spells/shield'), level: 1 },
        { ...createSheetSpell('Своё заклинание', null), level: 3 },
      ],
    },
    [source],
  );
}

/**
 * Единственный выбор источника.
 * @param document - лист
 */
function getChoice(document: SheetDocument): SheetChoice {
  const source = document.sources[0];
  const choice = source ? getSourceChoices(source, 20)[0] : undefined;

  if (!choice) {
    throw new Error('У источника нет выбора');
  }

  return choice;
}

describe('выборы без карточки справочника', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('вариант, описанный только в тексте умения, остаётся ответом', async () => {
    const api = vi.fn(() => Promise.reject(new Error('404')));

    vi.stubGlobal('useApi', () => api);

    const document = makeDocument({
      key: 'totem-spirit',
      type: 'OPTION',
      count: 1,
      options: [{ value: 'totem-spirit-wolf', name: 'Волк' }],
    });

    const answered = await answerSourceChoice(
      document,
      SOURCE_ID,
      getChoice(document),
      ['totem-spirit-wolf'],
      {},
    );

    expect(api).not.toHaveBeenCalled();
    expect(answered.sources).toHaveLength(1);

    expect(answered.sources[0]?.choiceAnswers).toEqual({
      'totem-spirit': ['totem-spirit-wolf'],
    });
  });

  it('«из своей книги» предлагает заклинания листа нужного круга', () => {
    const document = makeDocument({
      key: 'signature',
      type: 'SPELL',
      count: 2,
      onlyIfProficient: true,
      spellFilter: { level: 3 },
    });

    const choice = getChoice(document);
    const source = document.sources[0];

    if (!source) {
      throw new Error('Нет источника');
    }

    const context = getChoiceContext(document, source, choice);

    expect(getSearchedChoiceKinds(choice, context)).toEqual([]);

    expect(getStaticChoiceOptions(choice, context)).toEqual([
      { value: '/spells/fireball', label: 'Огненный шар' },
      { value: '/spells/fly', label: 'Полёт' },
    ]);
  });

  it('фирменное заклинание помечается подготовленным, а не добавляется', async () => {
    const document = makeDocument({
      key: 'signature',
      type: 'SPELL',
      count: 2,
      onlyIfProficient: true,
      alwaysPrepared: true,
      spellFilter: { level: 3 },
    });

    const choice = getChoice(document);

    const answered = await answerSourceChoice(
      document,
      SOURCE_ID,
      choice,
      ['/spells/fly'],
      {},
    );

    expect(answered.spells).toHaveLength(document.spells.length);

    expect(
      answered.spells
        .filter((spell) => spell.alwaysPrepared)
        .map((spell) => spell.name),
    ).toEqual(['Полёт']);

    const changed = await answerSourceChoice(
      answered,
      SOURCE_ID,
      choice,
      ['/spells/fireball'],
      {},
    );

    expect(
      changed.spells
        .filter((spell) => spell.alwaysPrepared)
        .map((spell) => spell.name),
    ).toEqual(['Огненный шар']);
  });
});
