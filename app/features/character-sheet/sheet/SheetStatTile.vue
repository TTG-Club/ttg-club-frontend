<script setup lang="ts">
  import { SHEET_BODY_LABELS } from '../model';
  import SheetPanel from './SheetPanel.vue';

  /**
   * Плитка показателя листа (мастерство, КД, инициатива): подпись на рамке и
   * крупное значение. С иконкой значение вписано в неё (КД — в щит).
   * Кликабельная плитка отдаёт `press`.
   */
  const {
    label,
    interactive = false,
    shortLabel = undefined,
    unit = undefined,
    icon = undefined,
    pressLabel = undefined,
  } = defineProps<{
    label: string;
    value: string | number;
    unit?: string;
    /** Иконка-подложка: значение стоит по её центру. */
    icon?: string;
    /** Короткая подпись для узкой плитки («КД» вместо «Класс доспеха»). */
    shortLabel?: string;
    interactive?: boolean;
    /** Подпись действия для скринридера; по умолчанию — бросок. */
    pressLabel?: string;
  }>();

  const emit = defineEmits<{
    press: [event: MouseEvent];
  }>();

  const [DefineValue, ReuseValue] = createReusableTemplate();

  const pressAriaLabel = computed(
    () => pressLabel ?? `${SHEET_BODY_LABELS.roll}: ${label}`,
  );
</script>

<template>
  <SheetPanel
    :title="label"
    :short-title="shortLabel"
    center-title
    :interactive="interactive"
  >
    <DefineValue>
      <!-- Отрицательные поля: щит выше строки значения, но плитку не растит -->
      <span
        v-if="icon"
        class="relative -my-2.5 flex size-11 items-center justify-center"
      >
        <UIcon
          :name="icon"
          class="absolute inset-0 size-full text-primary/40"
        />

        <span class="relative text-xl leading-none font-bold text-highlighted">
          {{ value }}
        </span>
      </span>

      <span
        v-else
        class="text-2xl leading-none font-bold text-highlighted"
      >
        {{ value }}

        <span
          v-if="unit"
          class="text-xs font-normal text-dimmed"
        >
          {{ unit }}
        </span>
      </span>
    </DefineValue>

    <button
      v-if="interactive"
      type="button"
      class="flex w-full cursor-pointer items-center justify-center pt-1 after:absolute after:inset-0 after:cursor-pointer"
      :aria-label="pressAriaLabel"
      @click.left.prevent="emit('press', $event)"
    >
      <ReuseValue />
    </button>

    <div
      v-else
      class="flex items-center justify-center pt-1"
    >
      <ReuseValue />
    </div>
  </SheetPanel>
</template>
