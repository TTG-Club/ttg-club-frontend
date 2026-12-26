import type { ContentDescription } from '~content/model';

import { z } from 'zod';

import { contentDescriptionSchema } from '~content/model';

/**
 * Умения расы из карточки справочника. В карточке 2014 вперемешку лежат
 * умения («Прирожденный атлет») и справочные разделы («Возраст», «Размер»,
 * «Имена»): умения отмечены флагом. У разновидности список `skills` — умения
 * основной расы и её собственные, `features` — только свои. Флаг и номер в
 * списках разные: в `features` — `feature` и `id`, в `skills` номера нет, а
 * флаг называется `opened`.
 */

/** Умение расы для списка особенностей листа. */
export interface RaceTrait {
  id: string;
  name: string;
  description: ContentDescription | null;
}

/**
 * Название умения расы для поиска повторов: один и тот же пункт приходит в
 * карточке разновидности дважды, а номер есть не у обоих.
 * @param name - название из карточки
 */
export function normalizeRaceTraitName(name: string): string {
  return name.trim().toLocaleLowerCase();
}

const raceTraitSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String).nullish(),
  name: z.string(),
  description: contentDescriptionSchema.nullish(),
  feature: z.boolean().nullish(),
  opened: z.boolean().nullish(),
});

const raceTraitsDetailSchema = z.object({
  features: z.array(z.unknown()).nullish(),
  skills: z.array(z.unknown()).nullish(),
});

/**
 * Умения расы из ответа карточки: только отмеченные флагом, без повторов
 * (у разновидности они есть и в `skills`, и в `features`).
 * @param raw - ответ карточки расы или разновидности
 */
export function parseRaceTraits(raw: unknown): Array<RaceTrait> {
  const detail = raceTraitsDetailSchema.safeParse(raw);

  if (!detail.success) {
    return [];
  }

  const entries = [
    ...(detail.data.skills ?? []),
    ...(detail.data.features ?? []),
  ];

  const seen = new Set<string>();
  const traits: Array<RaceTrait> = [];

  for (const entry of entries) {
    const parsed = raceTraitSchema.safeParse(entry);

    if (!parsed.success || !(parsed.data.feature ?? parsed.data.opened)) {
      continue;
    }

    const key = normalizeRaceTraitName(parsed.data.name);

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);

    traits.push({
      id: parsed.data.id ?? key,
      name: parsed.data.name.trim(),
      description: parsed.data.description ?? null,
    });
  }

  return traits;
}
