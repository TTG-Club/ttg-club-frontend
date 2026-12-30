import type {
  AbilityMethod,
  AbilityRaceChoice,
  AbilityScores,
  AbilitySettings,
  AbilitySlotKeys,
} from '../../model';

/** Всё, что выбрано в калькуляторе; ссылка несёт только текущий способ. */
export interface AbilityCalcState {
  method: AbilityMethod;
  race: AbilityRaceChoice;
  /** Броски в порядке следования. */
  rolls: Array<number | undefined>;
  randomKeys: AbilitySlotKeys;
  pointBuy: AbilityScores;
  standardKeys: AbilitySlotKeys;
}

/** Калькулятор из адреса: настройки и выбор. */
export interface AbilityCalcShare {
  settings: AbilitySettings;
  state: AbilityCalcState;
}
