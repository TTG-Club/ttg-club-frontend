import type { SheetDocument, SheetSource } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  addSources,
  catalogMechanicsSchema,
  createEmptySheetDocument,
  createSource,
  getChoiceAnswerLabel,
  getChoiceContext,
  getSearchedChoiceKinds,
  getSourceChoices,
  getStaticChoiceOptions,
  getToolCheckBonus,
  hasToolExpertise,
  removeSources,
  setOwnToolExpertise,
  setSourceAnswers,
  sheetDocumentSchema,
} from '~character-sheet/model';

const SOURCE_ID = 'feat';
const OTHER_ID = 'other';

/**
 * Черта с механикой из сырого блока.
 * @param mechanics - сырой блок механики
 * @param id - идентификатор источника
 */
function makeSource(mechanics: unknown, id = SOURCE_ID): SheetSource {
  return {
    ...createSource({
      kind: 'feat',
      name: 'Черта',
      mechanics: catalogMechanicsSchema.parse(mechanics),
    }),
    id,
  };
}

/**
 * Лист с источниками.
 * @param sources - источники
 */
function makeDocument(...sources: Array<SheetSource>): SheetDocument {
  return addSources(createEmptySheetDocument(), sources);
}

/**
 * Варианты выбора источника и виды, которые ищут в справочнике.
 * @param document - лист
 * @param key - ключ выбора
 */
function getPool(document: SheetDocument, key = 'k') {
  const source = document.sources.find(({ id }) => id === SOURCE_ID);

  const choice = source
    ? getSourceChoices(source, 1).find((candidate) => candidate.key === key)
    : undefined;

  if (!source || !choice) {
    throw new Error('Выбор не найден');
  }

  const context = getChoiceContext(document, source, choice);

  return {
    choice,
    options: getStaticChoiceOptions(choice, context) ?? [],
    searched: getSearchedChoiceKinds(choice, context),
  };
}

const TOOL_GRANT = { proficiencies: { tools: [{ url: '', name: 'Флейта' }] } };

describe('лист персонажа: выбор из нескольких видов', () => {
  it('«навык или инструмент»: навыки списком, инструменты поиском', () => {
    const { options, searched, choice } = getPool(
      makeDocument(
        makeSource({ choices: [{ key: 'k', types: ['SKILL', 'TOOL'] }] }),
      ),
    );

    expect(options).toHaveLength(18);
    expect(searched).toEqual(['tool']);
    expect(choice.label).toBe('Навыки / Инструменты');
    expect(getChoiceAnswerLabel(choice, 'tool:Флейта')).toBe('Флейта');
    expect(getChoiceAnswerLabel(choice, 'STEALTH')).toBe('Скрытность');
  });

  it('боевой стиль, взятый другим умением, второй раз не предлагается', () => {
    const mechanics = {
      choices: [
        {
          key: 'k',
          type: 'OPTION',
          options: [
            { value: '/options/dueling', name: 'Дуэлянт' },
            { value: '/options/archery', name: 'Стрельба' },
          ],
        },
      ],
    };

    const document = setSourceAnswers(
      makeDocument(makeSource(mechanics), makeSource(mechanics, OTHER_ID)),
      OTHER_ID,
      'k',
      ['/options/dueling'],
    );

    expect(
      getPool(document).options.map((option) => Boolean(option.disabled)),
    ).toEqual([true, false]);
  });

  it('каждый ответ выдаёт владение своего вида и снимается с источником', () => {
    let document = makeDocument(
      makeSource({
        choices: [
          {
            key: 'k',
            count: 4,
            types: ['SKILL', 'TOOL', 'WEAPON', 'LANGUAGE'],
          },
        ],
      }),
    );

    document = setSourceAnswers(document, SOURCE_ID, 'k', [
      'STEALTH',
      'tool:Флейта',
      'weapon:Кинжал',
      'DRACONIC',
    ]);

    expect(document.skills.STEALTH).toBe('proficient');

    expect(document.proficiencyGrants[0]).toMatchObject({
      tools: ['Флейта'],
      weapons: ['Кинжал'],
      languages: ['Драконий'],
    });

    document = removeSources(document, [SOURCE_ID]);

    expect(document.skills.STEALTH).toBe('none');
    expect(document.proficiencyGrants).toEqual([]);
  });

  it('варианты одного вида не ограничивают другой', () => {
    const { options, searched } = getPool(
      makeDocument(
        makeSource({
          choices: [
            {
              key: 'k',
              types: ['SKILL', 'LANGUAGE'],
              options: [{ value: 'HISTORY' }, { value: 'INSIGHT' }],
            },
          ],
        }),
      ),
    );

    expect(options.slice(0, 2).map(({ value }) => value)).toEqual([
      'HISTORY',
      'INSIGHT',
    ]);

    expect(options.length).toBeGreaterThan(10);
    expect(options.some(({ value }) => value === 'STEALTH')).toBe(false);
    expect(options.some(({ value }) => value === 'DRACONIC')).toBe(true);
    expect(searched).toEqual([]);
  });

  it('перечисленный инструмент отличается от навыка и языка', () => {
    const document = setSourceAnswers(
      makeDocument(
        makeSource({
          choices: [
            {
              key: 'k',
              types: ['SKILL', 'TOOL'],
              options: [
                { value: 'PERCEPTION' },
                { value: '/items/thieves', name: 'Воровские инструменты' },
              ],
            },
          ],
        }),
      ),
      SOURCE_ID,
      'k',
      ['/items/thieves'],
    );

    expect(getPool(document).searched).toEqual([]);

    expect(document.proficiencyGrants[0]?.tools).toEqual([
      'Воровские инструменты',
    ]);
  });
});

describe('лист персонажа: компетентность в инструментах', () => {
  it('выдаётся вместе с владением, «все инструменты» — без него', () => {
    const document = makeDocument(
      makeSource({
        proficiencies: { toolExpertise: [{ url: '', name: 'Набор повара' }] },
      }),
    );

    expect(document.proficiencyGrants[0]?.tools).toEqual(['Набор повара']);
    expect(hasToolExpertise(document, 'набор повара')).toBe(true);
    expect(hasToolExpertise(document, 'Флейта')).toBe(false);

    expect(
      hasToolExpertise(
        makeDocument(
          makeSource({ proficiencies: { allToolsExpertise: true } }),
        ),
        'Флейта',
      ),
    ).toBe(true);
  });

  it('повторное владение превращается в компетентность', () => {
    const cook = makeSource({
      choices: [
        {
          key: 'k',
          type: 'TOOL',
          options: [{ value: 'Флейта' }],
          expertiseIfProficient: true,
        },
      ],
    });

    const first = setSourceAnswers(makeDocument(cook), SOURCE_ID, 'k', [
      'Флейта',
    ]);

    expect(hasToolExpertise(first, 'Флейта')).toBe(false);

    const document = makeDocument(makeSource(TOOL_GRANT, OTHER_ID), cook);

    expect(getPool(document).options[0]).toMatchObject({
      hint: 'станет компетентностью',
    });

    expect(
      hasToolExpertise(
        setSourceAnswers(document, SOURCE_ID, 'k', ['Флейта']),
        'Флейта',
      ),
    ).toBe(true);
  });

  it('«из того, чем владеете» предлагает свои инструменты и взятое рядом', () => {
    const document = setSourceAnswers(
      makeDocument(
        makeSource(TOOL_GRANT, OTHER_ID),
        makeSource({
          choices: [
            { key: 'new', types: ['SKILL', 'TOOL'] },
            {
              key: 'k',
              types: ['SKILL', 'TOOL'],
              grants: 'EXPERTISE',
              onlyIfProficient: true,
            },
          ],
        }),
      ),
      SOURCE_ID,
      'new',
      ['STEALTH'],
    );

    const { options, searched } = getPool(document);

    expect(searched).toEqual([]);

    expect(
      options.filter(({ disabled }) => !disabled).map(({ value }) => value),
    ).toEqual(['STEALTH', 'tool:Флейта']);

    const answered = setSourceAnswers(document, SOURCE_ID, 'k', [
      'tool:Флейта',
    ]);

    expect(hasToolExpertise(answered, 'Флейта')).toBe(true);

    const stealth = setSourceAnswers(document, SOURCE_ID, 'k', ['STEALTH']);

    expect(stealth.skills.STEALTH).toBe('expertise');
  });

  it('отметку игрока можно поставить и снять, бонус удваивается', () => {
    const document = makeDocument(makeSource(TOOL_GRANT));
    const marked = setOwnToolExpertise(document, 'Флейта', true);

    expect(hasToolExpertise(marked, 'Флейта')).toBe(true);

    expect(
      hasToolExpertise(setOwnToolExpertise(marked, 'флейта', false), 'Флейта'),
    ).toBe(false);

    expect(getToolCheckBonus(2, 3, false)).toBe(5);
    expect(getToolCheckBonus(2, 3, true)).toBe(8);
  });

  it('старый лист без новых полей открывается', () => {
    const document = sheetDocumentSchema.parse({
      proficiencyGrants: [{ sourceId: 's', tools: ['Флейта'] }],
    });

    expect(document.ownToolExpertise).toEqual([]);
    expect(document.proficiencyGrants[0]?.toolExpertise).toEqual([]);
  });
});

describe('лист персонажа: языки вне справочника', () => {
  it('выдаются рядом с языками справочника', () => {
    const document = makeDocument(
      makeSource({
        proficiencies: { languages: ['DRACONIC'], otherLanguages: ['Акван'] },
      }),
    );

    expect(document.proficiencyGrants[0]?.languages).toEqual([
      'Драконий',
      'Акван',
    ]);
  });
});
