import type { WorkshopBackground } from './types';

import { z } from 'zod';

import { parseStartingEquipment } from '~character/model';
import { markupBlocksSchema } from '~content/model';

import { startingEquipmentFormSchema } from '../classes';
import { WORKSHOP_LIST_JOINER, WORKSHOP_VALIDATION } from '../constants';
import { mechanicsFieldsFormSchema, parseMechanicsFields } from '../mechanics';
import {
  workshopNameSchema,
  workshopRequiredMarkup,
  workshopRequiredText,
  workshopSourceSchema,
} from '../schemas';
import { getBackgroundSkills, getPersonalizationValues } from './utils';

const personalizationTableSchema = z.object({
  type: z.string(),
  tbody: z.array(z.array(z.string())).catch([]),
});

/**
 * Снаряжение из карточки — куски перечисления — одним блоком разметки через
 * запятую, как его правит редактор.
 * @param items - куски перечисления из API
 */
function toEquipmentBlocks(
  items: ReadonlyArray<string> | null | undefined,
): Array<string> {
  const joined = (items ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .join(WORKSHOP_LIST_JOINER);

  return joined ? [joined] : [];
}

const workshopBackgroundSchema = z.object({
  id: z.number(),
  name: workshopNameSchema,
  altName: z.string().nullish(),
  skills: z.array(z.string()).nullish(),
  toolOwnership: markupBlocksSchema.nullish(),
  equipments: z.array(z.string()).nullish(),
  startGold: z.number().nullish(),
  startingEquipment: z.unknown().optional(),
  description: markupBlocksSchema.nullish(),
  skillName: z.string().nullish(),
  skillDescription: markupBlocksSchema.nullish(),
  personalization: markupBlocksSchema.nullish(),
  personalizationTables: z.array(personalizationTableSchema).nullish(),
  language: z.string().nullish(),
  languages: z.array(z.string()).nullish(),
  lifeStyle: z.string().nullish(),
  mechanics: z.unknown().optional(),
  activeEffects: z.unknown().optional(),
  source: workshopSourceSchema,
});

/**
 * Предыстория из справочника для редактора. Карточка склеивает навыки
 * с «другими навыками» и отдаёт названия, а не коды, — они разбираются
 * обратно.
 * @param input - ответ сервера
 */
export function parseWorkshopBackground(input: unknown): WorkshopBackground {
  const background = workshopBackgroundSchema.parse(input);
  const skills = getBackgroundSkills(background.skills ?? []);

  return {
    id: background.id,
    name: background.name.rus,
    englishName: background.name.eng,
    altName: background.altName ?? '',
    skills: skills.values,
    otherSkills: skills.other,
    toolOwnership: background.toolOwnership ?? [],
    equipments: toEquipmentBlocks(background.equipments),
    startGold: background.startGold ?? null,
    startingEquipment:
      parseStartingEquipment(background.startingEquipment) ?? [],
    description: background.description ?? [],
    skillName: background.skillName ?? '',
    skillDescription: background.skillDescription ?? [],
    personalization: background.personalization ?? [],
    personalizationTables: (background.personalizationTables ?? []).map(
      (table) => ({
        type: table.type,
        values: getPersonalizationValues(table.tbody),
      }),
    ),
    language: background.language ?? '',
    languages: (background.languages ?? []).join(WORKSHOP_LIST_JOINER),
    lifeStyle: background.lifeStyle ?? '',
    ...parseMechanicsFields(background),
    source: background.source?.shortName,
  };
}

/** Форма предыстории: те же поля, что принимает бэкенд. */
export const backgroundFormSchema = z.object({
  name: workshopRequiredText,
  englishName: workshopRequiredText,
  altName: z.string(),
  skills: z.array(z.string()),
  otherSkills: z.string(),
  toolOwnership: markupBlocksSchema,
  equipments: markupBlocksSchema,
  startGold: z
    .number(WORKSHOP_VALIDATION.notNegative)
    .int(WORKSHOP_VALIDATION.notNegative)
    .min(0, WORKSHOP_VALIDATION.notNegative)
    .nullable(),
  startingEquipment: startingEquipmentFormSchema,
  languages: z.string(),
  language: z.string(),
  lifeStyle: z.string().optional(),
  description: workshopRequiredMarkup,
  skillName: z.string(),
  skillDescription: markupBlocksSchema,
  personalization: markupBlocksSchema,
  personalizationTables: z.array(
    z.object({
      type: z.string(),
      values: z.array(workshopRequiredText).min(1),
    }),
  ),
  ...mechanicsFieldsFormSchema,
});

export type BackgroundForm = z.infer<typeof backgroundFormSchema>;
