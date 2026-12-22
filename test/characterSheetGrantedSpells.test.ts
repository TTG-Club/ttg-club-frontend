import type {
  SheetClass,
  SheetDocument,
  SheetSource,
} from '~character-sheet/model';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addSources,
  applyLevelUpStep,
  buildSpellIndex,
  catalogMechanicsSchema,
  classMechanicsDetailSchema,
  createEmptySheetDocument,
  createSheetSpell,
  createSource,
  enrichClassMechanicsDetail,
  enrichMechanicsSpells,
  getPreparedBreakdown,
  getWizardGrantRows,
  loadFeatSource,
  removeClassLevel,
  removeSources,
  replaceSourceSpells,
  resetSpellIndex,
  resolveMechanicsSpells,
  setSourceAnswers,
  syncGrantedSpells,
  withArchetypeSpells,
} from '~character-sheet/model';

/** Ответ списка заклинаний справочника. */
const SPELL_LIST = [
  {
    name: { rus: 'Благословение', eng: 'Bless' },
    url: '/spells/bless',
    level: 1,
    school: 'очарование',
    concentration: true,
  },
  {
    name: { rus: 'Лечение ран', eng: 'Cure Wounds' },
    url: '/spells/cure_wounds',
    level: 1,
    school: 'воплощение',
  },
  {
    name: { rus: 'Малое восстановление', eng: 'Lesser Restoration' },
    url: '/spells/lesser_restoration',
    level: 2,
    school: 'ограждение',
  },
  {
    name: { rus: 'Туманный шаг', eng: 'Misty Step' },
    url: '/spells/misty_step',
    level: 2,
    school: 'вызов',
  },
  {
    name: { rus: 'Обнаружение магии', eng: 'Detect Magic' },
    url: '/spells/detect_magic',
    level: 1,
    school: 'прорицание',
    ritual: true,
    concentration: true,
  },
  { broken: true },
];

const INDEX = buildSpellIndex(SPELL_LIST);

/**
 * Лист с изменёнными полями поверх пустого.
 * @param patch - изменённые поля
 */
function makeDocument(patch: Partial<SheetDocument> = {}): SheetDocument {
  return { ...createEmptySheetDocument(), ...patch };
}

/**
 * Класс листа.
 * @param patch - изменённые поля
 */
function makeClass(patch: Partial<SheetClass> = {}): SheetClass {
  return {
    id: 'cleric',
    name: 'Жрец',
    url: '/classes/cleric',
    archetypeName: null,
    archetypeUrl: null,
    level: 1,
    hitDie: 8,
    hitPointGains: [8],
    ...patch,
  };
}

/**
 * Источник с механикой из сырого блока; выданные заклинания уже найдены в
 * справочнике.
 * @param kind - вид источника
 * @param mechanics - сырой блок механики
 * @param patch - изменённые поля
 */
function makeSource(
  kind: SheetSource['kind'],
  mechanics: unknown,
  patch: Partial<SheetSource> = {},
): SheetSource {
  return {
    ...createSource({
      kind,
      name: kind,
      mechanics: resolveMechanicsSpells(
        catalogMechanicsSchema.parse(mechanics),
        INDEX,
      ),
    }),
    ...patch,
  };
}

/** Таблица заклинаний домена жизни. */
const LIFE_DOMAIN_TABLE = {
  levelType: 'CLASS_LEVEL',
  classNameGenitive: 'жреца',
  levels: [
    {
      level: 1,
      spells: [
        { name: 'Благословение', url: '/spells/bless', advanced: null },
        { name: 'Лечение ран', url: '/spells/cure_wounds', advanced: null },
      ],
    },
    {
      level: 3,
      spells: [
        {
          name: 'Малое восстановление',
          url: '/spells/lesser_restoration',
          advanced: null,
        },
      ],
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  resetSpellIndex();
});

describe('заклинания без выбора: выдача из механики', () => {
  it('черта выдаёт заклинания своего уровня с пометкой источника', () => {
    const feat = makeSource('feat', {
      spells: {
        spells: [
          { url: '/spells/misty_step', name: 'Туманный шаг' },
          { url: '/spells/detect_magic', name: '', requiredLevel: 5 },
        ],
        spellcastingAbility: 'CHARISMA',
      },
    });

    const document = addSources(
      makeDocument({ classes: [makeClass({ level: 3 })] }),
      [feat],
    );

    expect(document.spells).toHaveLength(1);

    const [spell] = document.spells;

    expect(spell).toMatchObject({
      name: 'Туманный шаг',
      url: '/spells/misty_step',
      level: 2,
      school: 'вызов',
      sourceId: feat.id,
      isGranted: true,
      isPrepared: true,
      alwaysPrepared: false,
      spellcastingAbility: 'CHARISMA',
    });

    // Заклинание черты в предел подготовки не входит
    expect(getPreparedBreakdown(document, 'spells', []).count).toBe(0);
  });

  it('заклинание открывается с уровнем и закрывается при его снятии', () => {
    const sheetClass = makeClass({ level: 4 });

    const feat = makeSource('feat', {
      spells: {
        spells: [{ url: '/spells/detect_magic', name: '', requiredLevel: 5 }],
      },
    });

    let document = addSources(makeDocument({ classes: [sheetClass] }), [feat]);

    expect(document.spells).toHaveLength(0);

    document = applyLevelUpStep(document, {
      classId: sheetClass.id,
      newClass: null,
      classLevel: 5,
      hitPointGain: 5,
      subclass: null,
      sources: [],
    });

    expect(document.spells.map((spell) => spell.name)).toEqual([
      'Обнаружение магии',
    ]);

    expect(document.spells[0]?.isRitual).toBe(true);

    document = removeClassLevel(document, sheetClass.id);

    expect(document.spells).toHaveLength(0);
  });

  it('характеристика заклинаний берётся из ответа игрока и меняется с ним', () => {
    const race = makeSource('raceFeature', {
      spells: { spells: [{ url: '/spells/misty_step', name: '' }] },
      choices: [
        {
          key: 'spell-ability',
          type: 'SPELLCASTING_ABILITY',
          count: 1,
          options: [{ value: 'WISDOM' }, { value: 'CHARISMA' }],
        },
      ],
    });

    let document = addSources(makeDocument(), [race]);

    expect(document.spells[0]?.spellcastingAbility).toBeNull();

    document = setSourceAnswers(document, race.id, 'spell-ability', ['WISDOM']);

    expect(document.spells[0]?.spellcastingAbility).toBe('WISDOM');

    document = setSourceAnswers(document, race.id, 'spell-ability', [
      'CHARISMA',
    ]);

    expect(document.spells[0]?.spellcastingAbility).toBe('CHARISMA');

    // Поменянное игроком вручную ответ не трогает
    document = {
      ...document,
      spells: document.spells.map((spell) => ({
        ...spell,
        spellcastingAbility: 'INTELLIGENCE' as const,
      })),
    };

    document = setSourceAnswers(document, race.id, 'spell-ability', ['WISDOM']);

    expect(document.spells[0]?.spellcastingAbility).toBe('INTELLIGENCE');
  });

  it('выбранное заклинание получает характеристику источника', () => {
    const race = makeSource('raceFeature', {
      spells: { spellcastingAbility: 'INTELLIGENCE' },
      choices: [{ key: 'cantrip', type: 'CANTRIP', count: 1 }],
    });

    const document = replaceSourceSpells(
      addSources(makeDocument(), [race]),
      race.id,
      [],
      [createSheetSpell('Свет', '/spells/light')],
    );

    expect(document.spells[0]?.spellcastingAbility).toBe('INTELLIGENCE');
  });

  it('не найденное в справочнике заклинание не выдаётся', () => {
    const feat = makeSource('feat', {
      spells: { spells: [{ url: '/spells/unknown', name: 'Неизвестное' }] },
    });

    const document = addSources(makeDocument(), [feat]);

    expect(document.spells).toHaveLength(0);
  });
});

describe('заклинания без выбора: таблица архетипа', () => {
  it('таблица по уровням класса становится выдачей «всегда подготовлено»', () => {
    const mechanics = withArchetypeSpells(null, LIFE_DOMAIN_TABLE);

    expect(mechanics?.spells?.spells).toMatchObject([
      { url: '/spells/bless', requiredLevel: 1, alwaysPrepared: true },
      { url: '/spells/cure_wounds', requiredLevel: 1, alwaysPrepared: true },
      {
        url: '/spells/lesser_restoration',
        requiredLevel: 3,
        alwaysPrepared: true,
      },
    ]);
  });

  it('таблица по кругам заклинаний не выдаётся', () => {
    expect(
      withArchetypeSpells(null, {
        ...LIFE_DOMAIN_TABLE,
        levelType: 'SPELL_LEVEL',
      }),
    ).toBeNull();
  });

  it('заклинания домена приходят по уровню класса и не тратят предел', () => {
    const sheetClass = makeClass({
      level: 1,
      archetypeName: 'Домен жизни',
      archetypeUrl: '/classes/cleric/life',
    });

    const subclass = makeSource(
      'subclass',
      withArchetypeSpells(null, LIFE_DOMAIN_TABLE),
      { classId: sheetClass.id, level: 1 },
    );

    let document = addSources(makeDocument({ classes: [sheetClass] }), [
      subclass,
    ]);

    expect(document.spells.map((spell) => spell.url)).toEqual([
      '/spells/bless',
      '/spells/cure_wounds',
    ]);

    expect(document.spells.every((spell) => spell.alwaysPrepared)).toBe(true);
    expect(document.spells.every((spell) => spell.isPrepared)).toBe(true);
    expect(getPreparedBreakdown(document, 'spells', []).count).toBe(0);

    for (const level of [2, 3]) {
      document = applyLevelUpStep(document, {
        classId: sheetClass.id,
        newClass: null,
        classLevel: level,
        hitPointGain: 5,
        subclass: null,
        sources: [],
      });
    }

    expect(document.spells.map((spell) => spell.url)).toEqual([
      '/spells/bless',
      '/spells/cure_wounds',
      '/spells/lesser_restoration',
    ]);

    document = removeClassLevel(document, sheetClass.id);

    expect(document.spells).toHaveLength(2);
  });

  it('карточка архетипа: таблица вливается в механику и находится в справочнике', async () => {
    const api = vi.fn(() => Promise.resolve(SPELL_LIST));

    vi.stubGlobal('useApi', () => api);

    const detail = classMechanicsDetailSchema.parse({
      id: 3,
      mechanics: null,
      archetypeSpellTable: LIFE_DOMAIN_TABLE,
      traits: { features: [] },
    });

    const enriched = await enrichClassMechanicsDetail(detail);
    const refs = enriched.mechanics?.spells?.spells ?? [];

    expect(refs).toHaveLength(3);
    expect(refs.every((ref) => ref.catalog)).toBe(true);

    expect(refs[0]?.catalog).toEqual({
      level: 1,
      school: 'очарование',
      ritual: false,
      concentration: true,
    });

    expect(api).toHaveBeenCalledTimes(1);
  });
});

describe('заклинания без выбора: снятие и повторы', () => {
  it('снятие источника забирает выданное, а заклинания игрока остаются', () => {
    const feat = makeSource('feat', {
      spells: { spells: [{ url: '/spells/misty_step', name: 'Туманный шаг' }] },
    });

    const own = {
      ...createSheetSpell('Туманный шаг', '/spells/misty_step'),
      level: 2,
    };

    let document = addSources(makeDocument({ spells: [own] }), [feat]);

    expect(document.spells).toHaveLength(2);

    document = removeSources(document, [feat.id]);

    expect(document.spells).toEqual([own]);
  });

  it('повторная синхронизация не дублирует заклинания', () => {
    const feat = makeSource('feat', {
      spells: { spells: [{ url: '/spells/misty_step', name: 'Туманный шаг' }] },
    });

    const document = addSources(makeDocument(), [feat]);
    const again = syncGrantedSpells(syncGrantedSpells(document));

    expect(again.spells).toHaveLength(1);
    expect(again).toBe(document);
  });

  it('заклинание двух источников остаётся за вторым после снятия первого', () => {
    const grant = {
      spells: { spells: [{ url: '/spells/misty_step', name: 'Туманный шаг' }] },
    };

    const first = makeSource('feat', grant);
    const second = makeSource('raceFeature', grant);

    let document = addSources(makeDocument(), [first, second]);

    expect(document.spells).toHaveLength(1);
    expect(document.spells[0]?.sourceId).toBe(first.id);

    document = removeSources(document, [first.id]);

    expect(document.spells).toHaveLength(1);
    expect(document.spells[0]?.sourceId).toBe(second.id);
  });

  it('итог мастера показывает выданные заклинания', () => {
    const feat = makeSource('feat', {
      spells: { spells: [{ url: '/spells/misty_step', name: 'Туманный шаг' }] },
    });

    const document = addSources(makeDocument(), [feat]);

    expect(
      getWizardGrantRows(document, [feat.id]).find(
        (row) => row.key === 'spells',
      )?.values,
    ).toEqual(['Туманный шаг']);
  });
});

describe('заклинания без выбора: поиск в справочнике', () => {
  it('ссылка без адреса находится по названию, адрес без префикса — по адресу', async () => {
    const api = vi.fn(() => Promise.resolve(SPELL_LIST));

    vi.stubGlobal('useApi', () => api);

    const mechanics = await enrichMechanicsSpells(
      catalogMechanicsSchema.parse({
        spells: {
          spells: [
            { url: '', name: 'туманный шаг' },
            { url: 'bless', name: '' },
            { url: '', name: 'Cure Wounds' },
          ],
        },
      }),
    );

    expect(
      mechanics?.spells?.spells?.map((ref) => [ref.url, ref.name]),
    ).toEqual([
      ['/spells/misty_step', 'туманный шаг'],
      ['/spells/bless', 'Благословение'],
      ['/spells/cure_wounds', 'Cure Wounds'],
    ]);

    expect(api).toHaveBeenCalledWith(
      '/api/v1/spells',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('без выданных заклинаний справочник не запрашивается', async () => {
    const api = vi.fn(() => Promise.resolve(SPELL_LIST));

    vi.stubGlobal('useApi', () => api);

    await enrichMechanicsSpells(catalogMechanicsSchema.parse({ counters: [] }));

    expect(api).not.toHaveBeenCalled();
  });

  it('черта из справочника приходит с найденными заклинаниями', async () => {
    const api = vi.fn((url: string) =>
      Promise.resolve(
        url === '/api/v1/spells'
          ? SPELL_LIST
          : {
              name: { rus: 'Тронутый феями', eng: 'Fey Touched' },
              mechanics: {
                spells: {
                  spells: [{ url: '/spells/misty_step', name: 'Туманный шаг' }],
                },
              },
            },
      ),
    );

    vi.stubGlobal('useApi', () => api);

    const source = await loadFeatSource('feat', '/feats/fey_touched', {
      characterLevel: 1,
    });

    const document = addSources(makeDocument(), [source]);

    expect(document.spells[0]).toMatchObject({
      url: '/spells/misty_step',
      level: 2,
      isGranted: true,
      sourceId: source.id,
    });
  });

  it('справочник не загрузился — механика остаётся без снимков', async () => {
    vi.stubGlobal('useApi', () => () => Promise.reject(new Error('503')));

    const raw = catalogMechanicsSchema.parse({
      spells: { spells: [{ url: '/spells/bless', name: 'Благословение' }] },
    });

    const mechanics = await enrichMechanicsSpells(raw);

    expect(mechanics?.spells?.spells?.[0]?.catalog ?? null).toBeNull();
  });
});
