import type {
  ArchetypeSpellTableMechanics,
  CatalogMechanics,
  ClassMechanicsDetail,
  GrantedSpellCatalog,
  GrantedSpellRef,
} from './mechanics';
import type { SheetDocument, SheetSource, SheetSpell } from './schema';

import { z } from 'zod';

import { spellLinkSchema, SPELLS_SECTION } from '~character/model';
import { buildListRequest, SECTION_PAGE_SIZE_ALL } from '~section/model';

import { createSheetSpell } from './catalog';
import { getSourceLevel, getSourceSpellcastingAbility } from './choices';
import {
  ARCHETYPE_SPELL_TABLE_CLASS_LEVEL,
  CLASS_SPELL_GRANT_SOURCE_KINDS,
} from './constants';
import { catalogMechanicsSchema } from './mechanics';
import { toAbilityKey } from './utils';

/*
 * Заклинания, которые источник выдаёт без выбора: `mechanics.spells` черты,
 * умения класса, расы или предыстории и таблица заклинаний архетипа (домен
 * жреца, клятва паладина). Ссылки в механике — одни адреса и названия, поэтому
 * при загрузке записи лист добирает круг и школу из справочника и кладёт их
 * в снимок механики источника (`catalog` у ссылки). Дальше выдача чистая:
 * применение источника добавляет заклинания своего уровня с пометкой
 * `isGranted`, смена уровня и снятие источника — убирают лишние.
 */

/** Заклинание справочника в указателе для поиска выданных ссылок. */
interface SpellIndexEntry {
  url: string;
  name: string;
  catalog: NonNullable<GrantedSpellCatalog>;
}

/** Указатель справочника: по адресу и по названию (рус. и англ.). */
export interface SpellIndex {
  byUrl: ReadonlyMap<string, SpellIndexEntry>;
  byName: ReadonlyMap<string, SpellIndexEntry>;
}

/** Префикс адреса заклинания справочника. */
const SPELL_URL_PREFIX = `${SPELLS_SECTION.path}/`;

/** Указатель справочника, загруженный за сеанс; сбрасывается при ошибке. */
let spellIndexRequest: Promise<SpellIndex> | null = null;

/**
 * Адрес заклинания в виде справочника: `bless` → `/spells/bless`.
 * @param url - адрес из ссылки механики
 */
export function normalizeSpellUrl(url: string): string {
  const trimmed = url.trim();

  if (!trimmed || trimmed.startsWith('/')) {
    return trimmed;
  }

  return `${SPELL_URL_PREFIX}${trimmed}`;
}

/**
 * Название для поиска по указателю: без регистра и лишних пробелов.
 * @param name - название заклинания
 */
function toNameKey(name: string): string {
  return name.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

/**
 * Указатель справочника из списка заклинаний. Битые записи пропускаются.
 * @param values - ответ списка заклинаний
 */
export function buildSpellIndex(values: ReadonlyArray<unknown>): SpellIndex {
  const byUrl = new Map<string, SpellIndexEntry>();
  const byName = new Map<string, SpellIndexEntry>();

  for (const value of values) {
    const parsed = spellLinkSchema.safeParse(value);

    if (!parsed.success) {
      continue;
    }

    const spell = parsed.data;

    const entry: SpellIndexEntry = {
      url: spell.url,
      name: spell.name.rus,
      catalog: {
        level: spell.level,
        school: spell.school,
        ritual: Boolean(spell.ritual),
        concentration: Boolean(spell.concentration),
      },
    };

    byUrl.set(spell.url, entry);

    for (const name of [spell.name.rus, spell.name.eng]) {
      const key = name ? toNameKey(name) : '';

      if (key && !byName.has(key)) {
        byName.set(key, entry);
      }
    }
  }

  return { byUrl, byName };
}

/**
 * Указатель всего справочника заклинаний: один запрос за сеанс. В списке
 * есть круг, школа, ритуал и концентрация — этого достаточно, чтобы выдать
 * заклинание, и не нужно ходить за каждой карточкой отдельно.
 */
export function loadSpellIndex(): Promise<SpellIndex> {
  if (!spellIndexRequest) {
    const api = useApi();

    spellIndexRequest = api(SPELLS_SECTION.listUrl, {
      method: 'POST',
      body: buildListRequest({ page: 0, size: SECTION_PAGE_SIZE_ALL }),
    })
      .then((response: unknown) =>
        buildSpellIndex(z.array(z.unknown()).catch([]).parse(response)),
      )
      .catch((error: unknown) => {
        spellIndexRequest = null;

        throw error;
      });
  }

  return spellIndexRequest;
}

/** Сбрасывает загруженный указатель справочника (для тестов). */
export function resetSpellIndex(): void {
  spellIndexRequest = null;
}

/**
 * Ссылка с найденной записью справочника: по адресу, а без адреса или с
 * незнакомым адресом — по названию. Не найдено — ссылка как есть.
 * @param ref - ссылка механики
 * @param index - указатель справочника
 */
export function resolveGrantedSpellRef(
  ref: GrantedSpellRef,
  index: SpellIndex,
): GrantedSpellRef {
  const url = normalizeSpellUrl(ref.url);

  const entry =
    (url ? index.byUrl.get(url) : undefined)
    ?? (ref.name ? index.byName.get(toNameKey(ref.name)) : undefined);

  if (!entry) {
    return { ...ref, url };
  }

  return {
    ...ref,
    url: entry.url,
    name: ref.name || entry.name,
    catalog: entry.catalog,
  };
}

/**
 * Есть ли в механике выданные заклинания без снимка справочника.
 * @param mechanics - механика записи
 */
function hasUnresolvedSpells(mechanics: CatalogMechanics): boolean {
  return (mechanics?.spells?.spells ?? []).some((ref) => !ref.catalog);
}

/**
 * Механика с найденными в справочнике выданными заклинаниями.
 * @param mechanics - механика записи
 * @param index - указатель справочника
 */
export function resolveMechanicsSpells(
  mechanics: CatalogMechanics,
  index: SpellIndex,
): CatalogMechanics {
  const grant = mechanics?.spells;

  if (!mechanics || !grant?.spells?.length) {
    return mechanics;
  }

  return {
    ...mechanics,
    spells: {
      ...grant,
      spells: grant.spells.map((ref) => resolveGrantedSpellRef(ref, index)),
    },
  };
}

/**
 * Механика с кругами и школами выданных заклинаний из справочника.
 * Справочник запрашивается, только если искать есть что; не загрузился —
 * механика остаётся без снимков, и такие заклинания просто не выдаются.
 * @param mechanics - механика записи
 */
export async function enrichMechanicsSpells(
  mechanics: CatalogMechanics,
): Promise<CatalogMechanics> {
  if (!hasUnresolvedSpells(mechanics)) {
    return mechanics;
  }

  try {
    return resolveMechanicsSpells(mechanics, await loadSpellIndex());
  } catch {
    return mechanics;
  }
}

/**
 * Механика архетипа вместе с его таблицей заклинаний по уровням класса:
 * каждое заклинание таблицы становится выданным со своим уровнем и всегда
 * подготовленным. Таблица по кругам (расширенный список колдуна) не
 * выдаётся — это лишь доступность. Уже описанные в механике заклинания не
 * дублируются.
 * @param mechanics - механика архетипа
 * @param table - таблица заклинаний архетипа
 */
export function withArchetypeSpells(
  mechanics: CatalogMechanics,
  table: ArchetypeSpellTableMechanics,
): CatalogMechanics {
  const levelType = table?.levelType ?? ARCHETYPE_SPELL_TABLE_CLASS_LEVEL;

  if (
    !table?.levels.length
    || levelType !== ARCHETYPE_SPELL_TABLE_CLASS_LEVEL
  ) {
    return mechanics;
  }

  const base = mechanics ?? catalogMechanicsSchema.parse({});
  const existing = base?.spells?.spells ?? [];

  const known = new Set(
    existing.map((ref) => normalizeSpellUrl(ref.url)).filter(Boolean),
  );

  const added: Array<GrantedSpellRef> = table.levels.flatMap((row) =>
    row.spells.flatMap((spell) => {
      const url = normalizeSpellUrl(spell.url);

      if (!url || known.has(url)) {
        return [];
      }

      known.add(url);

      return [
        {
          url,
          name: spell.name,
          requiredLevel: row.level,
          spellcastingAbility: null,
          alwaysPrepared: true,
          limitedBySlots: null,
          catalog: null,
        },
      ];
    }),
  );

  if (!base || !added.length) {
    return mechanics;
  }

  return {
    ...base,
    spells: {
      spellcastingAbility: base.spells?.spellcastingAbility ?? null,
      alwaysPrepared: base.spells?.alwaysPrepared ?? null,
      spells: [...existing, ...added],
    },
  };
}

/**
 * Карточка класса или архетипа, где таблица заклинаний архетипа влита в
 * механику архетипа, а все выданные заклинания (верхний блок, умения,
 * корень архетипа) найдены в справочнике.
 * @param detail - механика карточки
 */
export async function enrichClassMechanicsDetail(
  detail: ClassMechanicsDetail,
): Promise<ClassMechanicsDetail> {
  const merged: ClassMechanicsDetail = {
    ...detail,
    mechanics: withArchetypeSpells(
      detail.mechanics,
      detail.archetypeSpellTable,
    ),
  };

  const carriers = [
    merged.mechanics,
    merged.traits?.archetype?.mechanics,
    ...(merged.traits?.features ?? []).map((feature) => feature.mechanics),
  ];

  if (!carriers.some((mechanics) => hasUnresolvedSpells(mechanics ?? null))) {
    return merged;
  }

  let index: SpellIndex;

  try {
    index = await loadSpellIndex();
  } catch {
    return merged;
  }

  const traits = merged.traits;

  return {
    ...merged,
    mechanics: resolveMechanicsSpells(merged.mechanics, index),
    traits: traits
      ? {
          ...traits,
          archetype: traits.archetype
            ? {
                ...traits.archetype,
                mechanics: resolveMechanicsSpells(
                  traits.archetype.mechanics,
                  index,
                ),
              }
            : traits.archetype,
          features: traits.features.map((feature) => ({
            ...feature,
            mechanics: resolveMechanicsSpells(feature.mechanics, index),
          })),
        }
      : traits,
  };
}

/**
 * Заклинания, которые источник выдаёт на текущем уровне: найденные в
 * справочнике ссылки с открытым уровнем (уровень класса у источников
 * класса, уровень персонажа у остальных), без повторов по адресу.
 * Подготовка — у ссылки, затем у выдачи, а у источников класса по
 * умолчанию «всегда подготовлено»; характеристика — у ссылки, затем у
 * выдачи, затем из ответа игрока («Интеллект, Мудрость или Харизма»).
 * @param document - лист персонажа
 * @param source - источник механики
 */
export function getSourceGrantedSpells(
  document: SheetDocument,
  source: SheetSource,
): Array<SheetSpell> {
  const grant = source.mechanics?.spells;

  if (!grant?.spells?.length) {
    return [];
  }

  const level = getSourceLevel(document, source);
  const isClassGrant = CLASS_SPELL_GRANT_SOURCE_KINDS.includes(source.kind);
  const sourceAbility = getSourceSpellcastingAbility(source, level);
  const seen = new Set<string>();

  return grant.spells.flatMap((ref) => {
    const { catalog } = ref;

    if (
      !catalog
      || !ref.url
      || seen.has(ref.url)
      || (ref.requiredLevel ?? 0) > level
    ) {
      return [];
    }

    seen.add(ref.url);

    const alwaysPrepared =
      ref.alwaysPrepared ?? grant.alwaysPrepared ?? isClassGrant;

    return [
      {
        ...createSheetSpell(ref.name, ref.url),
        level: catalog.level,
        school: catalog.school,
        isRitual: catalog.ritual,
        isConcentration: catalog.concentration,
        sourceId: source.id,
        isGranted: true,
        alwaysPrepared,
        // Заклинания вида и черт предел не тратят и стоят готовыми, выдачу
        // класса без отметки игрок готовит сам
        isPrepared: alwaysPrepared || !isClassGrant,
        spellcastingAbility:
          toAbilityKey(ref.spellcastingAbility) ?? sourceAbility,
      },
    ];
  });
}

/**
 * Приводит выданные заклинания источника к его текущему уровню: недостающие
 * добавляются, ставшие недоступными (уровень снизился, ссылку убрали)
 * снимаются. Заклинания игрока и выбранные в выборах не трогаются; уже
 * выданное другим источником заклинание повторно не добавляется.
 * @param document - лист персонажа
 * @param source - источник механики
 */
export function syncSourceGrantedSpells(
  document: SheetDocument,
  source: SheetSource,
): SheetDocument {
  const wanted = getSourceGrantedSpells(document, source);
  const wantedUrls = new Set(wanted.map((spell) => spell.url));

  const kept = document.spells.filter(
    (spell) =>
      !spell.isGranted
      || spell.sourceId !== source.id
      || wantedUrls.has(spell.url),
  );

  const grantedUrls = new Set(
    kept.flatMap((spell) => (spell.isGranted && spell.url ? [spell.url] : [])),
  );

  const added = wanted.filter(
    (spell) => spell.url && !grantedUrls.has(spell.url),
  );

  if (!added.length && kept.length === document.spells.length) {
    return document;
  }

  return { ...document, spells: [...kept, ...added] };
}

/**
 * Приводит выданные заклинания всех источников к текущим уровням: после
 * повышения и понижения уровня и после снятия источников (заклинание,
 * выданное двумя источниками, остаётся за вторым).
 * @param document - лист персонажа
 */
export function syncGrantedSpells(document: SheetDocument): SheetDocument {
  const ids = new Set(document.sources.map((source) => source.id));

  // Выданное снятым источником уходит, даже если снятие прошло мимо
  // `removeSources`
  const orphansFree = document.spells.every(
    (spell) => !spell.isGranted || (spell.sourceId && ids.has(spell.sourceId)),
  )
    ? document
    : {
        ...document,
        spells: document.spells.filter(
          (spell) =>
            !spell.isGranted || (spell.sourceId && ids.has(spell.sourceId)),
        ),
      };

  return document.sources.reduce(
    (current, source) => syncSourceGrantedSpells(current, source),
    orphansFree,
  );
}
