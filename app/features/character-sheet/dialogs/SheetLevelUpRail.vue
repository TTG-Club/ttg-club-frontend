<script setup lang="ts">
  import type { LevelUpRailItem } from '../model';

  import { LAYOUT_DRAWER_QUERY } from '~/shared/consts';

  import { LEVEL_UP_TEXT } from '../model';

  /**
   * Рельса шагов мастера уровней, как в core-app. На широком экране —
   * список слева: класс и уровень, под ними содержимое шага, рядом — сколько
   * выборов не сделано. На узком — лента чипов над содержимым.
   */
  const { items } = defineProps<{
    items: Array<LevelUpRailItem>;
  }>();

  const model = defineModel<number>({ required: true });

  const isWide = useMediaQuery(LAYOUT_DRAWER_QUERY);
  const list = useTemplateRef<HTMLElement>('list');

  /**
   * Вид пункта списка: текущий залит, недоступный приглушён.
   * @param item - пункт рельсы
   */
  function getItemClass(item: LevelUpRailItem): string {
    if (item.state === 'current') {
      return 'bg-elevated text-highlighted';
    }

    return item.isReachable
      ? 'cursor-pointer text-toned hover:bg-elevated/60'
      : 'text-dimmed';
  }

  const entries = computed(() =>
    items.map((item) => ({
      ...item,
      icon:
        item.state === 'done' ? 'tabler:circle-check-filled' : 'tabler:circle',
      iconClass: item.state === 'upcoming' ? 'text-dimmed' : 'text-primary',
      itemClass: getItemClass(item),
      nestedClass: item.isNested ? 'ml-4 border-l border-default pl-2' : '',
      chipClass:
        item.state === 'current'
          ? 'border-primary bg-primary/10'
          : 'border-default',
      pendingLabel: `${LEVEL_UP_TEXT.pendingLabel}: ${item.pending}`,
      ariaCurrent: item.state === 'current' ? ('step' as const) : undefined,
    })),
  );

  /**
   * Возвращает к пройденному шагу.
   * @param value - номер экрана
   */
  function select(value: number): void {
    model.value = value;
  }

  // Открытый шаг докручивается в видимую часть рельсы
  watch(
    model,
    () => {
      list.value
        ?.querySelector('[aria-current="step"]')
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    },
    { flush: 'post' },
  );
</script>

<template>
  <nav :aria-label="LEVEL_UP_TEXT.railLabel">
    <ol
      v-if="isWide"
      ref="list"
      class="flex flex-col gap-1"
    >
      <li
        v-for="entry in entries"
        :key="entry.value"
        :class="entry.nestedClass"
      >
        <button
          type="button"
          class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors"
          :class="entry.itemClass"
          :disabled="!entry.isReachable"
          :aria-current="entry.ariaCurrent"
          @click.left.exact.prevent="select(entry.value)"
        >
          <UIcon
            :name="entry.icon"
            class="mt-0.5 size-4 shrink-0"
            :class="entry.iconClass"
          />

          <span class="flex min-w-0 grow flex-col">
            <span class="text-sm font-medium">{{ entry.title }}</span>

            <span
              v-if="entry.subtitle"
              class="text-xs text-dimmed"
            >
              {{ entry.subtitle }}
            </span>
          </span>

          <UBadge
            v-if="entry.pending"
            :label="entry.pending"
            :aria-label="entry.pendingLabel"
            color="warning"
            variant="subtle"
            size="sm"
            class="shrink-0"
          />
        </button>
      </li>
    </ol>

    <ol
      v-else
      ref="list"
      class="flex gap-2 overflow-x-auto pb-2"
    >
      <li
        v-for="entry in entries"
        :key="entry.value"
        class="shrink-0"
      >
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm whitespace-nowrap"
          :class="entry.chipClass"
          :disabled="!entry.isReachable"
          :aria-current="entry.ariaCurrent"
          @click.left.exact.prevent="select(entry.value)"
        >
          <UIcon
            :name="entry.icon"
            class="size-4 shrink-0"
            :class="entry.iconClass"
          />

          <span>{{ entry.title }}</span>

          <UBadge
            v-if="entry.pending"
            :label="entry.pending"
            :aria-label="entry.pendingLabel"
            color="warning"
            variant="subtle"
            size="sm"
          />
        </button>
      </li>
    </ol>
  </nav>
</template>
