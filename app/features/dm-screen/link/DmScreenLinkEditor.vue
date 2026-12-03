<script setup lang="ts">
  import type { DmScreenLinkColor, DmScreenLinkStyle } from '../model';

  import { useDmScreenLinks } from '../composables';
  import {
    DM_SCREEN_ICON,
    DM_SCREEN_LINK_COLOR_OPTIONS,
    DM_SCREEN_LINK_PICK_CLASS,
    DM_SCREEN_LINK_STYLE_OPTIONS,
    DM_SCREEN_LINK_STYLE_VARIANT,
    DM_SCREEN_TEXT,
    toDmScreenPointReference,
  } from '../model';

  /**
   * Настройка линии соединения: всплывает там, где по линии дважды нажали.
   * В ней выбирают стиль (сплошная, штрихами, точками) и цвет из цветов
   * темы, здесь же линию убирают. Выбор применяется сразу, окно остаётся
   * открытым, пока не нажмут мимо или Esc.
   */
  const {
    editedLink,
    isEditing,
    editorPoint,
    closeEditor,
    restyle,
    removeEdited,
  } = useDmScreenLinks();

  const isOpen = computed({
    get: () => isEditing.value,
    set: (opened) => {
      if (!opened) {
        closeEditor();
      }
    },
  });

  // Окно встаёт у точки нажатия, а не у какого-то элемента страницы
  const reference = computed(() =>
    editorPoint.value ? toDmScreenPointReference(editorPoint.value) : undefined,
  );

  const styleOptions = computed(() =>
    DM_SCREEN_LINK_STYLE_OPTIONS.map((styleOption) => ({
      ...styleOption,
      isPicked: styleOption.style === editedLink.value?.style,
      variant:
        styleOption.style === editedLink.value?.style
          ? DM_SCREEN_LINK_STYLE_VARIANT.picked
          : DM_SCREEN_LINK_STYLE_VARIANT.idle,
    })),
  );

  const colorOptions = computed(() =>
    DM_SCREEN_LINK_COLOR_OPTIONS.map((colorOption) => ({
      ...colorOption,
      isPicked: colorOption.color === editedLink.value?.color,
      pickClass:
        colorOption.color === editedLink.value?.color
          ? DM_SCREEN_LINK_PICK_CLASS.picked
          : DM_SCREEN_LINK_PICK_CLASS.idle,
    })),
  );

  /**
   * Меняет стиль линии.
   * @param style - сплошная, штрихами или точками
   */
  function pickStyle(style: DmScreenLinkStyle): void {
    restyle({ style });
  }

  /**
   * Меняет цвет линии.
   * @param color - цвет темы
   */
  function pickColor(color: DmScreenLinkColor): void {
    restyle({ color });
  }
</script>

<template>
  <UPopover
    v-model:open="isOpen"
    :reference
  >
    <template #content>
      <div
        role="group"
        :aria-label="DM_SCREEN_TEXT.linkEditor"
        class="flex flex-col gap-3 p-3"
      >
        <div class="flex flex-col gap-1.5">
          <span class="text-xs text-muted">{{ DM_SCREEN_TEXT.linkStyle }}</span>

          <div class="flex items-center gap-1">
            <UTooltip
              v-for="styleOption in styleOptions"
              :key="styleOption.style"
              :text="styleOption.label"
            >
              <UButton
                :icon="styleOption.icon"
                :aria-label="styleOption.label"
                :aria-pressed="styleOption.isPicked"
                :variant="styleOption.variant"
                color="neutral"
                @click.left.exact.prevent="pickStyle(styleOption.style)"
              />
            </UTooltip>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="text-xs text-muted">{{ DM_SCREEN_TEXT.linkColor }}</span>

          <div class="flex items-center gap-2 px-1">
            <UTooltip
              v-for="colorOption in colorOptions"
              :key="colorOption.color"
              :text="colorOption.label"
            >
              <button
                type="button"
                :aria-label="colorOption.label"
                :aria-pressed="colorOption.isPicked"
                class="size-5 cursor-pointer rounded-full"
                :class="[colorOption.swatchClass, colorOption.pickClass]"
                @click.left.exact.prevent="pickColor(colorOption.color)"
              />
            </UTooltip>
          </div>
        </div>

        <UButton
          :icon="DM_SCREEN_ICON.linkRemove"
          :label="DM_SCREEN_TEXT.linkRemove"
          color="error"
          variant="soft"
          size="sm"
          block
          @click.left.exact.prevent="removeEdited"
        />
      </div>
    </template>
  </UPopover>
</template>
