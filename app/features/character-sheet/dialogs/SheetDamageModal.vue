<script setup lang="ts">
  import type { AbilityKey, DamageDiceGroup, DamageRollSource } from '../model';

  import { useSheetRoll, useSheetStats } from '../composables';
  import {
    ABILITY_LABELS,
    DAMAGE_DICE_GROUPS_MAX,
    DAMAGE_ROLL_DICE_COUNT,
    DEFAULT_DAMAGE_DICE_FACES,
    formatModifier,
    getDamageBaseHint,
    getDamageDiceFormula,
    getSwappedRollModifier,
    parseDamageNotation,
    ROLL_ABILITY_AUTO,
    ROLL_ABILITY_OPTIONS,
    ROLL_ACTION_LABELS,
    ROLL_BONUS_MAX,
    ROLL_BONUS_MIN,
    ROLL_DICE_FACES_OPTIONS,
    SHEET_DAMAGE_MODAL_LABELS,
    SHEET_ICON,
    SHEET_ROLL_MODAL_LABELS,
  } from '../model';

  /**
   * Окно броска урона и лечения: формула по правилам разобрана на кости и
   * бонус, игрок может поменять кости, докинуть лишние, подменить
   * характеристику и добавить бонус. Открывается через `useOverlay`.
   */
  const props = withDefaults(
    defineProps<{
      /** Заголовок окна («Урон: Длинный меч»). */
      title: string;

      /** Подпись броска в истории. */
      rollLabel: string;

      /** Разбор броска урона: кости, бонусы и характеристика по отдельности. */
      damage: DamageRollSource;

      /** Надпись на кнопке броска. */
      actionLabel?: string;

      /** Бросок лечит, а не ранит: кости подписаны без слова «урон». */
      isHealing?: boolean;
    }>(),
    {
      actionLabel: ROLL_ACTION_LABELS.damage,
      isHealing: false,
    },
  );

  const emit = defineEmits<{
    /** Закрытие окна; `true` — бросок сделан, а не отменён. */
    close: [rolled?: boolean];
  }>();

  const { stats } = useSheetStats();
  const { rollDamage } = useSheetRoll();

  const baseNotation = parseDamageNotation(props.damage.notation);

  // Кости правятся игроком: их можно поменять и докинуть лишнюю кость бонусом
  // от мастера. Черновик живёт до закрытия — оверлей снимает окно.
  const diceGroups = ref<DamageDiceGroup[]>(baseNotation.dice);

  const draftBonus = ref(0);

  const draftAbility = ref<AbilityKey | typeof ROLL_ABILITY_AUTO>(
    ROLL_ABILITY_AUTO,
  );

  // Подменять нечего, если модификатор характеристики в урон не входит: у
  // заклинаний он уже сложен в формулу справочника.
  const canSwapAbility = computed(() => props.damage.ability !== null);

  const abilityKey = computed<AbilityKey | null>(() =>
    draftAbility.value === ROLL_ABILITY_AUTO
      ? props.damage.ability
      : draftAbility.value,
  );

  // Подмена считается от модификатора по правилам: так в него не попадают
  // расхождения между значениями листа и эффектов.
  const abilityModifier = computed(() => {
    const base = props.damage.ability;
    const selected = abilityKey.value;

    if (!base || !selected) {
      return props.damage.abilityModifier;
    }

    return getSwappedRollModifier(
      stats.value.abilities,
      props.damage.abilityModifier,
      base,
      selected,
    );
  });

  /** Бонус базового броска: плоские слагаемые формулы плюс характеристика. */
  const baseBonus = computed(
    () =>
      baseNotation.flatBonus
      + props.damage.weaponBonus
      + props.damage.effectBonus
      + abilityModifier.value,
  );

  const formula = computed(() =>
    getDamageDiceFormula(diceGroups.value, baseBonus.value + draftBonus.value),
  );

  const baseHint = computed(() =>
    getDamageBaseHint(props.damage, abilityKey.value, abilityModifier.value),
  );

  const diceLabel = computed(() =>
    props.isHealing
      ? SHEET_DAMAGE_MODAL_LABELS.healDice
      : SHEET_DAMAGE_MODAL_LABELS.dice,
  );

  // Поля стоят в ряд, поэтому подсказки под ними короткие: длинные фразы
  // растянули бы соседнюю колонку по высоте.
  const abilityHelp = computed(() =>
    props.damage.ability
      ? `${SHEET_ROLL_MODAL_LABELS.abilityHelpPrefix} ${ABILITY_LABELS[props.damage.ability].name}`
      : '',
  );

  const bonusHelp = computed(
    () =>
      `${SHEET_ROLL_MODAL_LABELS.bonusHelpPrefix} (${formatModifier(baseBonus.value)}) ${SHEET_ROLL_MODAL_LABELS.bonusHelpSuffix}`,
  );

  const canAddDice = computed(
    () => diceGroups.value.length < DAMAGE_DICE_GROUPS_MAX,
  );

  // Последнюю кость убрать нельзя: без неё урон перестал бы быть броском.
  const canRemoveDice = computed(() => diceGroups.value.length > 1);

  const isRollDisabled = computed(() => !formula.value);

  /** Добавление кости бонусом: номинал потом меняется селектом. */
  function addDice(): void {
    diceGroups.value = [
      ...diceGroups.value,
      { count: DAMAGE_ROLL_DICE_COUNT.min, faces: DEFAULT_DAMAGE_DICE_FACES },
    ];
  }

  /**
   * Убирает группу костей.
   * @param diceIndex - номер группы в списке
   */
  function removeDice(diceIndex: number): void {
    diceGroups.value = diceGroups.value.filter(
      (_, index) => index !== diceIndex,
    );
  }

  function rollAndClose(): void {
    rollDamage(props.rollLabel, formula.value);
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
            {{ SHEET_DAMAGE_MODAL_LABELS.formula }}
          </span>

          <span class="font-mono text-2xl font-bold text-highlighted">
            {{ formula }}
          </span>

          <span class="text-center text-xs text-muted">
            {{ baseHint }}
          </span>
        </div>

        <div class="flex flex-col gap-2">
          <span
            class="text-[10px] font-bold tracking-wider text-muted uppercase"
          >
            {{ diceLabel }}
          </span>

          <div
            v-for="(diceGroup, diceIndex) in diceGroups"
            :key="diceIndex"
            class="flex items-center gap-2"
          >
            <UInputNumber
              v-model="diceGroup.count"
              :min="DAMAGE_ROLL_DICE_COUNT.min"
              :max="DAMAGE_ROLL_DICE_COUNT.max"
              class="w-32"
            />

            <USelect
              v-model="diceGroup.faces"
              :items="ROLL_DICE_FACES_OPTIONS"
              class="flex-1"
            />

            <UButton
              :icon="SHEET_ICON.remove"
              color="neutral"
              variant="ghost"
              :disabled="!canRemoveDice"
              :aria-label="SHEET_DAMAGE_MODAL_LABELS.removeDie"
              @click.left.exact.prevent="removeDice(diceIndex)"
            />
          </div>

          <UButton
            :label="SHEET_DAMAGE_MODAL_LABELS.addDie"
            :icon="SHEET_ICON.add"
            color="neutral"
            variant="outline"
            :disabled="!canAddDice"
            block
            @click.left.exact.prevent="addDice"
          />
        </div>

        <!-- Настройки броска идут одним рядом; без селекта характеристики
          «Доп. бонус» занимает ряд целиком -->
        <div class="flex flex-col gap-4 sm:flex-row">
          <UFormField
            v-if="canSwapAbility"
            :label="SHEET_DAMAGE_MODAL_LABELS.ability"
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
            :label="SHEET_DAMAGE_MODAL_LABELS.bonus"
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
      </div>
    </template>

    <template #footer>
      <UButton
        :label="actionLabel"
        :icon="SHEET_ICON.rollD20"
        color="primary"
        size="lg"
        :disabled="isRollDisabled"
        block
        @click.left.exact.prevent="rollAndClose"
      />
    </template>
  </UModal>
</template>
