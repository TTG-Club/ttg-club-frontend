<script setup lang="ts">
  import type { MenuItem } from '../../../navigation/model';

  import { MENU_EXTERNAL_ICON, MENU_EXTERNAL_TARGET } from '../model';

  const { items } = defineProps<{
    label: string;
    items: Array<MenuItem>;
    /** Раздел во всю ширину меню: пункты встают рядами в колонки меню. */
    isWide?: boolean;
  }>();

  // Пункт на другой сайт открывается в новой вкладке и помечен стрелкой
  const links = computed(() =>
    items.map((link) => ({
      ...link,
      target: link.external ? MENU_EXTERNAL_TARGET : undefined,
      trailingIcon: link.external ? MENU_EXTERNAL_ICON : undefined,
    })),
  );
</script>

<template>
  <section>
    <h3 class="mb-1.5 px-2.5 text-lg leading-6 font-semibold text-title">
      {{ label }}
    </h3>

    <ul :class="[$style.list, { [$style.wide]: isWide }]">
      <li
        v-for="link in links"
        :key="link.href"
      >
        <UButton
          :to="link.href"
          :target="link.target"
          :icon="link.icon"
          :trailing-icon="link.trailingIcon"
          color="neutral"
          variant="ghost"
          active-variant="soft"
          active-color="primary"
          block
          :ui="{
            base: 'justify-start gap-2.5 px-2.5 py-2 text-left font-normal',
            leadingIcon: 'size-4.5 text-muted',
            trailingIcon: 'size-3.5 text-dimmed',
            label: 'min-w-0 wrap-break-word whitespace-normal',
          }"
          :class="$style.item"
          :active-class="$style.active"
          :label="link.label"
        />
      </li>
    </ul>
  </section>
</template>

<style lang="scss" module>
  .list {
    display: grid;
    gap: 2px 8px;
  }

  // Колонки те же, что у сетки разделов (см. .content в AppMenu), поэтому
  // пункты стоят ровно под ними, а новые добавляют ряд снизу
  .wide {
    @container (width >= 480px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @container (width >= 760px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  // Иконка пункта подхватывает цвет текста при наведении и на текущем разделе
  .item {
    &:hover,
    &.active {
      :global(.iconify) {
        color: currentcolor;
      }
    }
  }
</style>
