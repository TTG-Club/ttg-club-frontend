import type { ActiveEffect } from '~active-effects/model';

import type { SheetDocument, SheetResource, SheetSource } from './schema';

import {
  DEFAULT_ACTIVATION_AMOUNT,
  withActivationDefaults,
} from '~active-effects/model';

import { createFormulaContext, getResourceMax } from './counters';

/*
 * Эффекты умений и черт на листе: какие действуют сейчас и как их включает
 * игрок. Эффект источника действует по умолчанию, пока игрок его не
 * выключил. Эффект с применением или включением («Ярость») и эффект,
 * выключенный в справочнике, ложатся выключенными — как у VTTG
 * (`withActivationDefaults`): их включает игрок, и включение тратит счётчик
 * применения, если он задан.
 */

/** Счётчик, который тратит включение эффекта, и сколько с него уходит. */
export interface SourceEffectCost {
  resource: SheetResource;
  amount: number;
  /** Сколько осталось на счётчике до траты. */
  remaining: number;
}

/** Итог переключения эффекта источника. */
export interface SourceEffectToggle {
  document: SheetDocument;
  /** Счётчик, которого не хватило на включение; лист тогда не меняется. */
  shortage: SourceEffectCost | null;
}

/**
 * Лежит ли эффект источника выключенным, пока его не включит игрок: выключен
 * в справочнике либо применяется или включается.
 * @param effect - эффект источника
 */
export function isSourceEffectOffByDefault(effect: ActiveEffect): boolean {
  return withActivationDefaults(effect).disabled;
}

/**
 * Действует ли эффект источника сейчас.
 * @param source - источник
 * @param effect - эффект источника
 */
export function isSourceEffectActive(
  source: Pick<SheetSource, 'disabledEffects' | 'enabledEffects'>,
  effect: ActiveEffect,
): boolean {
  return isSourceEffectOffByDefault(effect)
    ? source.enabledEffects.includes(effect.id)
    : !source.disabledEffects.includes(effect.id);
}

/**
 * Действующие эффекты источника. Включённый игроком эффект снимает с себя
 * выключенность справочника — иначе движок листа его пропустил бы.
 * @param source - источник
 */
export function getActiveSourceEffects(
  source: Pick<
    SheetSource,
    'activeEffects' | 'disabledEffects' | 'enabledEffects'
  >,
): Array<ActiveEffect> {
  return source.activeEffects
    .filter((effect) => isSourceEffectActive(source, effect))
    .map((effect) =>
      effect.disabled ? { ...effect, disabled: false } : effect,
    );
}

/**
 * Ресурс листа, который тратит включение эффекта: сначала счётчик того же
 * источника с ключом применения, иначе — единственный ресурс листа с этим
 * ключом. Несколько чужих с тем же ключом — не угадываем.
 * @param document - лист персонажа
 * @param sourceId - источник эффекта
 * @param counterKey - ключ счётчика применения
 */
function findActivationResource(
  document: SheetDocument,
  sourceId: string,
  counterKey: string,
): SheetResource | null {
  const sameKey = document.resources.filter(
    (resource) => resource.counterKey === counterKey,
  );

  const own = sameKey.find((resource) => resource.sourceId === sourceId);

  if (own) {
    return own;
  }

  return sameKey.length === 1 ? (sameKey[0] ?? null) : null;
}

/**
 * Во что обходится включение эффекта источника; null — включение бесплатно
 * или счётчика на листе нет.
 * @param document - лист персонажа
 * @param sourceId - источник эффекта
 * @param effect - эффект источника
 */
export function getSourceEffectCost(
  document: SheetDocument,
  sourceId: string,
  effect: ActiveEffect,
): SourceEffectCost | null {
  const counterKey = effect.activation?.counter;

  if (!counterKey) {
    return null;
  }

  const resource = findActivationResource(document, sourceId, counterKey);

  if (!resource) {
    return null;
  }

  const max = getResourceMax(resource, createFormulaContext(document));

  return {
    resource,
    amount: effect.activation?.amount ?? DEFAULT_ACTIVATION_AMOUNT,
    remaining: Math.max(0, max - resource.used),
  };
}

/**
 * Включает или выключает эффект источника. Включение эффекта с применением
 * тратит его счётчик; не хватает — лист не меняется, а нехватка
 * возвращается. Выключение ничего не возвращает на счётчик.
 * @param document - лист персонажа
 * @param sourceId - идентификатор источника
 * @param effectId - идентификатор эффекта
 */
export function toggleSourceEffect(
  document: SheetDocument,
  sourceId: string,
  effectId: string,
): SourceEffectToggle {
  const source = document.sources.find((entry) => entry.id === sourceId);
  const effect = source?.activeEffects.find((entry) => entry.id === effectId);

  if (!source || !effect) {
    return { document, shortage: null };
  }

  const isEnabling = !isSourceEffectActive(source, effect);

  const cost = isEnabling
    ? getSourceEffectCost(document, sourceId, effect)
    : null;

  if (cost && cost.remaining < cost.amount) {
    return { document, shortage: cost };
  }

  const toggle = (ids: Array<string>): Array<string> =>
    ids.includes(effectId)
      ? ids.filter((id) => id !== effectId)
      : [...ids, effectId];

  const offByDefault = isSourceEffectOffByDefault(effect);

  const patchedSource: SheetSource = {
    ...source,
    enabledEffects: offByDefault
      ? toggle(source.enabledEffects)
      : source.enabledEffects,
    disabledEffects: offByDefault
      ? source.disabledEffects
      : toggle(source.disabledEffects),
  };

  return {
    document: {
      ...document,
      sources: document.sources.map((entry) =>
        entry.id === sourceId ? patchedSource : entry,
      ),
      resources: cost
        ? document.resources.map((resource) =>
            resource.id === cost.resource.id
              ? { ...resource, used: resource.used + cost.amount }
              : resource,
          )
        : document.resources,
    },
    shortage: null,
  };
}
