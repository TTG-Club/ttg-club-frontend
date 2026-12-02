<script setup lang="ts">
  import { useDmScreenLinks, useDmScreenView } from '../composables';
  import {
    DM_SCREEN_LINK_CANCEL_KEY,
    DM_SCREEN_LINK_LINE_CLASS,
    DM_SCREEN_LINK_MARK,
    DM_SCREEN_LINK_REMOVE_KEYS,
    DM_SCREEN_TEXT,
    getDmScreenLinkArrow,
    getDmScreenLinkCurve,
    isDmScreenEditableTarget,
    isOutsideDmScreenLink,
    toDmScreenLinkStroke,
  } from '../model';

  /**
   * Линии соединений на поле ширмы: плавные кривые между сторонами окон и
   * областей со стрелкой на конце, куда линия приходит. Лежат под окнами и
   * идут за ними, когда те двигают. Клик по линии выделяет её — на концах
   * появляются ручки, — двойной клик открывает настройку. Выделенную линию
   * убирают клавишей Delete, а нажатие мимо снимает выделение.
   *
   * Сам слой указатель не ловит, ловит только полоса вдоль каждой линии:
   * она шире самой линии, иначе в тонкую линию не попасть.
   */
  const {
    lines,
    selectedLine,
    select,
    clearSelection,
    removeSelected,
    openEditor,
  } = useDmScreenLinks();

  const { view } = useDmScreenView();

  const lineViews = computed(() =>
    lines.value.map(({ link, ends }) => {
      const stroke = toDmScreenLinkStroke(link.style, view.value.zoom);

      return {
        id: link.id,
        curve: getDmScreenLinkCurve(ends.from, ends.to),
        arrow: getDmScreenLinkArrow(ends.from, ends.to, stroke.arrowSize),
        colorClass: DM_SCREEN_LINK_LINE_CLASS[link.color],
        stroke,
        isSelected: link.id === selectedLine.value?.link.id,
      };
    }),
  );

  /**
   * Открывает настройку линии там, где по ней нажали.
   * @param id - соединение
   * @param event - двойной клик по линии
   */
  function editLine(id: string, event: MouseEvent): void {
    openEditor(id, { x: event.clientX, y: event.clientY });
  }

  /**
   * Нажатие мимо линий и их ручек снимает выделение.
   * @param event - нажатие где угодно на странице
   */
  function clearSelectionOutside(event: PointerEvent): void {
    if (isOutsideDmScreenLink(event.target)) {
      clearSelection();
    }
  }

  /**
   * Убирает выделенную линию по клавише. Пока набирают текст, та же
   * клавиша стирает буквы, а линию не трогает.
   * @param event - нажатие клавиши
   */
  function removeSelectedByKey(event: KeyboardEvent): void {
    if (selectedLine.value && !isDmScreenEditableTarget(event.target)) {
      event.preventDefault();
      removeSelected();
    }
  }

  // На перехвате: холст отменяет своё нажатие раньше, чем оно всплывёт
  useEventListener('pointerdown', clearSelectionOutside, { capture: true });

  onKeyStroke(DM_SCREEN_LINK_REMOVE_KEYS, removeSelectedByKey);
  onKeyStroke(DM_SCREEN_LINK_CANCEL_KEY, clearSelection);
</script>

<template>
  <svg
    class="pointer-events-none absolute top-0 left-0 size-px overflow-visible"
  >
    <g
      v-for="line in lineViews"
      :key="line.id"
      :class="line.colorClass"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <!-- Подсветка под выделенной линией -->
      <path
        v-if="line.isSelected"
        :d="line.curve"
        :stroke-width="line.stroke.selectedWidth"
        stroke="currentColor"
        class="text-primary opacity-40"
      />

      <path
        v-bind="DM_SCREEN_LINK_MARK"
        :d="line.curve"
        :stroke-width="line.stroke.hitWidth"
        stroke="transparent"
        pointer-events="stroke"
        class="cursor-pointer"
        @click.left.exact.prevent="select(line.id)"
        @dblclick.left.exact.prevent="editLine(line.id, $event)"
      >
        <title>{{ DM_SCREEN_TEXT.linkLineHint }}</title>
      </path>

      <path
        :d="line.curve"
        :stroke-width="line.stroke.width"
        :stroke-dasharray="line.stroke.dashes"
        stroke="currentColor"
      />

      <!-- Стрелка на конце, куда линия приходит: всегда сплошная -->
      <path
        :d="line.arrow"
        :stroke-width="line.stroke.width"
        stroke="currentColor"
      />
    </g>
  </svg>
</template>
