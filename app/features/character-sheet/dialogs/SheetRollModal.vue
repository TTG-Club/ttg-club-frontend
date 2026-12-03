<script setup lang="ts">
  import type { AbilityKey, SheetRollMode } from '../model';

  import { useSheetRoll, useSheetStats } from '../composables';
  import {
    ABILITY_LABELS,
    DEFAULT_ROLL_DICE_FACES,
    DICE_NOTATION_LETTER,
    formatModifier,
    getCheckFormula,
    getSwappedRollModifier,
    ROLL_ABILITY_AUTO,
    ROLL_ABILITY_OPTIONS,
    ROLL_ACTION_LABELS,
    ROLL_BONUS_MAX,
    ROLL_BONUS_MIN,
    ROLL_DICE_FACES_OPTIONS,
    ROLL_MODE_OPTIONS,
    SHEET_ICON,
    SHEET_ROLL_MODAL_LABELS,
  } from '../model';

  interface RollModeButton {
    value: SheetRollMode;
    label: string;
    icon?: string;
    color: 'primary' | 'neutral';
    variant: 'soft' | 'outline';
  }

  /**
   * Окно броска проверки, спасброска, инициативы и атаки: перед броском игрок
   * видит формулу и может подменить характеристику, кость, добавить бонус и
   * выбрать преимущество или помеху. Открывается через `useOverlay`.
   */
  const props = withDefaults(
    defineProps<{
      /** Заголовок окна («Проверка: Сила»). */
      title: string;

      /** Подпись броска в истории («Сила», «Атака: Длинный меч»). */
      rollLabel: string;

      /** Модификатор броска по правилам. */
      modifier: number;

      /** Характеристика, от которой бросок идёт по правилам. */
      ability: AbilityKey;

      /** Надпись на кнопке броска. */
      actionLabel?: string;

      /**
       * Режим броска по эффектам листа и модификаторам клика — им окно
       * открывается. Игрок волен переключить его сам.
       */
      mode?: SheetRollMode;
    }>(),
    {
      actionLabel: ROLL_ACTION_LABELS.check,
      mode: 'normal',
    },
  );

  const emit = defineEmits<{
    /** Закрытие окна; `true` — бросок сделан, а не отменён. */
    close: [rolled?: boolean];
  }>();

  const { stats } = useSheetStats();
  const { rollCheck } = useSheetRoll();

  // Черновики живут, только пока окно открыто: оверлей снимает его после
  // закрытия, и следующий бросок снова начинается с к20 и с «Авто».
  const draftBonus = ref(0);

  const rollMode = ref<SheetRollMode>(props.mode);

  const draftAbility = ref<AbilityKey | typeof ROLL_ABILITY_AUTO>(
    ROLL_ABILITY_AUTO,
  );

  const draftDiceFaces = ref(DEFAULT_ROLL_DICE_FACES);

  // Подмена характеристики считается по значениям листа, а не по переданному
  // модификатору: в нём уже сложены мастерство и бонусы, их трогать нельзя.
  const modifier = computed(() =>
    draftAbility.value === ROLL_ABILITY_AUTO
      ? props.modifier
      : getSwappedRollModifier(
          stats.value.abilities,
          props.modifier,
          props.ability,
          draftAbility.value,
        ),
  );

  const formula = computed(() =>
    getCheckFormula(
      modifier.value,
      rollMode.value,
      draftBonus.value,
      draftDiceFaces.value,
    ),
  );

  // Поля стоят в ряд, поэтому подсказки под ними короткие: длинные фразы
  // растянули бы соседние колонки по высоте.
  const abilityHelp = computed(
    () =>
      `${SHEET_ROLL_MODAL_LABELS.abilityHelpPrefix} ${ABILITY_LABELS[props.ability].name}`,
  );

  const diceHelp = `${SHEET_ROLL_MODAL_LABELS.diceHelpPrefix} ${DICE_NOTATION_LETTER}${DEFAULT_ROLL_DICE_FACES}`;

  const bonusHelp = computed(
    () =>
      `${SHEET_ROLL_MODAL_LABELS.bonusHelpPrefix} (${formatModifier(modifier.value)}) ${SHEET_ROLL_MODAL_LABELS.bonusHelpSuffix}`,
  );

  const modeButtons = computed<RollModeButton[]>(() =>
    ROLL_MODE_OPTIONS.map((option) => ({
      ...option,
      color: option.value === rollMode.value ? 'primary' : 'neutral',
      variant: option.value === rollMode.value ? 'soft' : 'outline',
    })),
  );

  /**
   * Выбор режима броска.
   * @param mode - обычный, с преимуществом или с помехой
   */
  function selectMode(mode: SheetRollMode): void {
    rollMode.value = mode;
  }

  function rollAndClose(): void {
    rollCheck(props.rollLabel, formula.value, rollMode.value);
    emit('close', true);
  }
</script>

<template>
  <UModal :title="title">
    <template #body>
      <div class="flex flex-col gap-4">
        <div
          class="flex flex-col items-center gap-1 rounded-lg bg-elevated/40 p-4"
        >
          <span
            class="text-[10px] font-bold tracking-wider text-muted uppercase"
          >
            {{ SHEET_ROLL_MODAL_LABELS.formula }}
          </span>

          <span class="font-mono text-2xl font-bold text-highlighted">
            {{ formula }}
          </span>
        </div>

        <!-- Настройки броска идут одним рядом; на узком экране колонки
          складываются друг под друга -->
        <div class="flex flex-col gap-4 sm:flex-row">
          <UFormField
            :label="SHEET_ROLL_MODAL_LABELS.ability"
            :help="abilityHelp"
            class="min-w-0 flex-1"
          >
            <USelect
              v-model="draftAbility"
              :items="ROLL_ABILITY_OPTIONS"
              class="w-full"
            />
          </UFormField>

          <UFormField
            :label="SHEET_ROLL_MODAL_LABELS.dice"
            :help="diceHelp"
            class="min-w-0 flex-1"
          >
            <USelect
              v-model="draftDiceFaces"
              :items="ROLL_DICE_FACES_OPTIONS"
              class="w-full"
            />
          </UFormField>

          <UFormField
            :label="SHEET_ROLL_MODAL_LABELS.bonus"
            :help="bonusHelp"
            class="min-w-0 flex-1"
          >
            <UInputNumber
              v-model="draftBonus"
              :min="ROLL_BONUS_MIN"
              :max="ROLL_BONUS_MAX"
              class="w-full"
            />
          </UFormField>
        </div>

        <div class="flex flex-col gap-2">
          <span
            class="text-[10px] font-bold tracking-wider text-muted uppercase"
          >
            {{ SHEET_ROLL_MODAL_LABELS.mode }}
          </span>

          <div class="grid grid-cols-3 gap-2">
            <UButton
              v-for="modeButton in modeButtons"
              :key="modeButton.value"
              :label="modeButton.label"
              :icon="modeButton.icon"
              :color="modeButton.color"
              :variant="modeButton.variant"
              block
              @click.left.exact.prevent="selectMode(modeButton.value)"
            />
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <UButton
        :label="actionLabel"
        :icon="SHEET_ICON.rollD20"
        color="primary"
        size="lg"
        block
        @click.left.exact.prevent="rollAndClose"
      />
    </template>
  </UModal>
</template>
