import type { ActiveEffect } from '~active-effects/model';

import type { CatalogMechanics } from './mechanics';
import type {
  AbilityBonuses,
  SheetDocument,
  SheetSource,
  SheetSpell,
  SourceKind,
} from './schema';

import { clamp, partition } from 'es-toolkit';

import {
  countValue,
  getSourceAbilityIncreases,
  getSourceAbilityLimit,
  getSourceGrantedProficiencies,
  getSourceLevel,
  getSourceSpellcastingAbility,
} from './choices';
import {
  ABILITY_KEYS,
  ABILITY_SCORE,
  RACE_ABILITY_VARIANT_CHOICE_KEY,
  RACE_ABILITY_VARIANT_ITEM_PREFIX,
} from './constants';
import { syncSourceResources } from './counters';
import { syncGrantedSpells, syncSourceGrantedSpells } from './grantedSpells';
import { applyProficiencyGrant, removeProficiencyGrant } from './grants';
import { createSheetElementId } from './utils';

/*
 * Источники механики на листе: добавление, пересчёт после ответа на выбор и
 * снятие. Источник применяет к листу владения (через журнал выдач),
 * прибавки к характеристикам, ресурсы своих счётчиков и заклинательную
 * характеристику; снятие забирает ровно своё — и у всех источников, которые
 * появились из его выборов (черта умения, вариант умения).
 */

/** Поля нового источника; необязательные получают пустые значения. */
export interface SourceDraft {
  kind: SourceKind;
  name: string;
  url?: string | null;
  parentId?: string | null;
  choiceKey?: string | null;
  classId?: string | null;
  level?: number | null;
  characterLevel?: number | null;
  mechanics?: CatalogMechanics;
  activeEffects?: Array<ActiveEffect>;
  choiceAnswers?: Record<string, Array<string>>;
}

/**
 * Новый источник механики.
 * @param draft - поля источника
 */
export function createSource(draft: SourceDraft): SheetSource {
  return {
    id: createSheetElementId(),
    kind: draft.kind,
    name: draft.name,
    url: draft.url ?? null,
    parentId: draft.parentId ?? null,
    choiceKey: draft.choiceKey ?? null,
    classId: draft.classId ?? null,
    level: draft.level ?? null,
    characterLevel: draft.characterLevel ?? null,
    mechanics: draft.mechanics ?? null,
    activeEffects: draft.activeEffects ?? [],
    disabledEffects: [],
    enabledEffects: [],
    choiceAnswers: draft.choiceAnswers ?? {},
    abilityIncreases: {},
  };
}

/**
 * Источник листа по идентификатору.
 * @param document - лист персонажа
 * @param id - идентификатор источника
 */
export function findSource(
  document: SheetDocument,
  id: string,
): SheetSource | undefined {
  return document.sources.find((source) => source.id === id);
}

/**
 * Меняет источник листа.
 * @param document - лист персонажа
 * @param id - идентификатор источника
 * @param change - новый источник из текущего
 */
function patchSource(
  document: SheetDocument,
  id: string,
  change: (source: SheetSource) => SheetSource,
): SheetDocument {
  return {
    ...document,
    sources: document.sources.map((source) =>
      source.id === id ? change(source) : source,
    ),
  };
}

/**
 * Характеристики после замены прибавок источника: прежние снимаются, новые
 * применяются с пределом. Применённое число запоминается — снятие вернёт
 * ровно его, даже если прибавка упёрлась в предел.
 * @param document - лист персонажа
 * @param source - источник механики
 */
function applySourceAbilityIncreases(
  document: SheetDocument,
  source: SheetSource,
): SheetDocument {
  const wanted = getSourceAbilityIncreases(source);
  const limit = getSourceAbilityLimit(source);
  const abilities = { ...document.abilities };
  const applied: AbilityBonuses = {};

  for (const key of ABILITY_KEYS) {
    const reverted = abilities[key] - (source.abilityIncreases[key] ?? 0);
    const increase = wanted[key] ?? 0;

    const next = increase
      ? Math.max(reverted, Math.min(reverted + increase, limit))
      : reverted;

    abilities[key] = clamp(next, ABILITY_SCORE.min, ABILITY_SCORE.max);

    if (next !== reverted) {
      applied[key] = next - reverted;
    }
  }

  return patchSource({ ...document, abilities }, source.id, (current) => ({
    ...current,
    abilityIncreases: applied,
  }));
}

/**
 * Заклинательная характеристика из источника, если у листа её ещё нет: из
 * выдачи заклинаний механики или из ответа на выбор характеристики.
 * @param document - лист персонажа
 * @param source - источник механики
 */
function applySourceSpellcastingAbility(
  document: SheetDocument,
  source: SheetSource,
): SheetDocument {
  if (document.spellcastingAbility) {
    return document;
  }

  const ability = getSourceSpellcastingAbility(
    source,
    getSourceLevel(document, source),
  );

  return ability ? { ...document, spellcastingAbility: ability } : document;
}

/**
 * Снимает заклинательную характеристику, которую дали снятые источники, и
 * берёт её у первого оставшегося источника, где она есть. Характеристику,
 * которой у снятых источников нет, выбрал игрок — она остаётся.
 * @param before - лист до снятия
 * @param after - лист без снятых источников
 * @param removedIds - идентификаторы снятых источников
 */
function releaseSpellcastingAbility(
  before: SheetDocument,
  after: SheetDocument,
  removedIds: ReadonlySet<string>,
): SheetDocument {
  const ability = before.spellcastingAbility;

  const isReleased =
    ability !== null
    && before.sources.some(
      (source) =>
        removedIds.has(source.id)
        && getSourceSpellcastingAbility(source, getSourceLevel(before, source))
          === ability,
    );

  if (!isReleased) {
    return after;
  }

  return after.sources.reduce(applySourceSpellcastingAbility, {
    ...after,
    spellcastingAbility: null,
  });
}

/**
 * Применяет источник к листу заново: владения, прибавки к характеристикам,
 * ресурсы, заклинательную характеристику и заклинания без выбора.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 */
export function applySource(
  document: SheetDocument,
  sourceId: string,
): SheetDocument {
  const source = findSource(document, sourceId);

  if (!source) {
    return document;
  }

  const granted = applyProficiencyGrant(
    document,
    source.id,
    getSourceGrantedProficiencies(document, source),
  );

  const withAbilities = applySourceAbilityIncreases(granted, source);
  const current = findSource(withAbilities, sourceId) ?? source;

  return syncSourceGrantedSpells(
    applySourceSpellcastingAbility(
      syncSourceResources(withAbilities, current),
      current,
    ),
    current,
  );
}

/**
 * Добавляет источники и применяет их по порядку.
 * @param document - лист персонажа
 * @param sources - новые источники
 */
export function addSources(
  document: SheetDocument,
  sources: ReadonlyArray<SheetSource>,
): SheetDocument {
  return sources.reduce(
    (current, source) =>
      applySource(
        { ...current, sources: [...current.sources, source] },
        source.id,
      ),
    document,
  );
}

/**
 * Источник и все, кто появился из его выборов, — по цепочке родителей.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 */
export function getSourceTree(
  document: SheetDocument,
  sourceId: string,
): Array<string> {
  const ids = [sourceId];

  for (let index = 0; index < ids.length; index++) {
    const parentId = ids[index];

    for (const source of document.sources) {
      if (source.parentId === parentId && !ids.includes(source.id)) {
        ids.push(source.id);
      }
    }
  }

  return ids;
}

/**
 * Снимает источники и всё, что появилось из их выборов: владения, прибавки
 * к характеристикам, ресурсы, заклинания и заклинательную характеристику.
 * @param document - лист персонажа
 * @param sourceIds - идентификаторы источников
 */
export function removeSources(
  document: SheetDocument,
  sourceIds: ReadonlyArray<string>,
): SheetDocument {
  const ids = new Set(sourceIds.flatMap((id) => getSourceTree(document, id)));

  const stripped = [...ids].reduce((current, id) => {
    const source = findSource(current, id);

    if (!source) {
      return current;
    }

    const abilities = { ...current.abilities };

    for (const key of ABILITY_KEYS) {
      abilities[key] = clamp(
        abilities[key] - (source.abilityIncreases[key] ?? 0),
        ABILITY_SCORE.min,
        ABILITY_SCORE.max,
      );
    }

    return { ...removeProficiencyGrant(current, id), abilities };
  }, document);

  const remaining: SheetDocument = {
    ...stripped,
    sources: stripped.sources.filter((source) => !ids.has(source.id)),
    resources: stripped.resources.filter(
      (resource) => !resource.sourceId || !ids.has(resource.sourceId),
    ),
    spells: stripped.spells.filter(
      (spell) => !spell.sourceId || !ids.has(spell.sourceId),
    ),
  };

  // Заклинание, которое выдавали и снятый, и оставшийся источник, остаётся
  // за оставшимся
  return syncGrantedSpells(
    releaseSpellcastingAbility(document, remaining, ids),
  );
}

/**
 * Ответы без выборов прежнего варианта повышения расы, если сменился сам
 * вариант: иначе взятые там характеристики помечались бы «уже взято» в
 * новом варианте.
 * @param answers - ответы источника
 * @param key - ключ меняемого выбора
 * @param values - новые значения
 */
function withoutStaleVariantAnswers(
  answers: SheetSource['choiceAnswers'],
  key: string,
  values: ReadonlyArray<string>,
): SheetSource['choiceAnswers'] {
  const previous = answers[key] ?? [];

  const isVariantChange =
    key === RACE_ABILITY_VARIANT_CHOICE_KEY
    && (previous.length !== values.length
      || previous.some((value, index) => value !== values[index]));

  if (!isVariantChange) {
    return answers;
  }

  return Object.fromEntries(
    Object.entries(answers).filter(
      ([answerKey]) => !answerKey.startsWith(RACE_ABILITY_VARIANT_ITEM_PREFIX),
    ),
  );
}

/**
 * Источники прежнего ответа, которым не нашлось места в новом. Копий варианта
 * остаётся столько, сколько раз он назван в ответе; лишними первыми становятся
 * копии, где игрок ещё ничего не выбрал, затем — взятые последними.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 * @param key - ключ выбора
 * @param values - выбранные значения
 */
function getOrphanSourceIds(
  document: SheetDocument,
  sourceId: string,
  key: string,
  values: ReadonlyArray<string>,
): Array<string> {
  const [answered, untouched] = partition(
    document.sources.filter(
      (source) => source.parentId === sourceId && source.choiceKey === key,
    ),
    (source) =>
      Object.values(source.choiceAnswers).some(({ length }) => length),
  );

  const kept = new Map<string, number>();

  return [...answered, ...untouched].flatMap((source) => {
    const url = source.url ?? '';
    const count = kept.get(url) ?? 0;

    if (count >= countValue(values, url)) {
      return [source.id];
    }

    kept.set(url, count + 1);

    return [];
  });
}

/**
 * Меняет ответ на выбор источника и применяет источник заново. Источники,
 * появившиеся из прежнего ответа и не названные в новом, снимаются.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 * @param key - ключ выбора
 * @param values - выбранные значения
 */
export function setSourceAnswers(
  document: SheetDocument,
  sourceId: string,
  key: string,
  values: ReadonlyArray<string>,
): SheetDocument {
  const orphans = getOrphanSourceIds(document, sourceId, key, values);

  const answered = patchSource(
    removeSources(document, orphans),
    sourceId,
    (source) => ({
      ...source,
      choiceAnswers: {
        ...withoutStaleVariantAnswers(source.choiceAnswers, key, values),
        [key]: [...values],
      },
    }),
  );

  return applySource(
    updateAnsweredSpellAbility(document, answered, sourceId),
    sourceId,
  );
}

/**
 * Переносит новый ответ о заклинательной характеристике на лист и на уже
 * лежащие в книге заклинания источника. Характеристику, которую игрок
 * поменял вручную, ответ не трогает.
 * @param before - лист до ответа
 * @param after - лист с ответом
 * @param sourceId - идентификатор источника
 */
function updateAnsweredSpellAbility(
  before: SheetDocument,
  after: SheetDocument,
  sourceId: string,
): SheetDocument {
  const previousSource = findSource(before, sourceId);
  const nextSource = findSource(after, sourceId);

  if (!previousSource || !nextSource) {
    return after;
  }

  const previous = getSourceSpellcastingAbility(
    previousSource,
    getSourceLevel(before, previousSource),
  );

  const next = getSourceSpellcastingAbility(
    nextSource,
    getSourceLevel(after, nextSource),
  );

  if (previous === next) {
    return after;
  }

  return {
    ...after,
    spellcastingAbility:
      after.spellcastingAbility === previous ? next : after.spellcastingAbility,
    spells: after.spells.map((spell) =>
      spell.sourceId === sourceId && spell.spellcastingAbility === previous
        ? { ...spell, spellcastingAbility: next }
        : spell,
    ),
  };
}

/**
 * Заменяет заклинания выбора источника: снятые ответом уходят, новые
 * добавляются с пометкой источника.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 * @param removedUrls - адреса заклинаний, снятых с ответа
 * @param added - новые заклинания
 */
export function replaceSourceSpells(
  document: SheetDocument,
  sourceId: string,
  removedUrls: ReadonlyArray<string>,
  added: ReadonlyArray<SheetSpell>,
): SheetDocument {
  const kept = document.spells.filter(
    (spell) =>
      spell.sourceId !== sourceId || !removedUrls.includes(spell.url ?? ''),
  );

  const source = findSource(document, sourceId);

  const ability = source
    ? getSourceSpellcastingAbility(source, getSourceLevel(document, source))
    : null;

  const fresh = added.filter(
    (spell) =>
      !kept.some(
        (candidate) =>
          candidate.sourceId === sourceId && candidate.url === spell.url,
      ),
  );

  return {
    ...document,
    spells: [
      ...kept,
      ...fresh.map((spell) => ({
        ...spell,
        sourceId,
        spellcastingAbility: spell.spellcastingAbility ?? ability,
      })),
    ],
  };
}

/**
 * Применяет все источники заново — после смены уровня, когда растут
 * количества выборов и максимумы ресурсов.
 * @param document - лист персонажа
 */
export function reapplySources(document: SheetDocument): SheetDocument {
  return document.sources.reduce(
    (current, source) => applySource(current, source.id),
    document,
  );
}
