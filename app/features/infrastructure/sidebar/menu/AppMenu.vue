<script setup lang="ts">
  import { HamburgerIcon } from '~/shared/ui/hamburger-icon';
  import { SiteLogo } from '~/shared/ui/site-logo';

  import {
    getMenuColumns,
    getVisibleMenuSections,
    MENU_SECTIONS,
  } from '../../navigation/model';
  import { SidebarPopover } from '../popover';
  import {
    MENU_SITE_DESCRIPTION,
    MENU_SITE_TITLE,
    MENU_TOGGLE_LABEL,
  } from './model';
  import { MenuFooter, MenuSection } from './ui';

  const route = useRoute();

  const isOpened = ref(false);

  const { isEditor } = useUser();

  const visibleSections = computed(() =>
    getVisibleMenuSections(MENU_SECTIONS, isEditor.value),
  );

  const columns = computed(() => getMenuColumns(visibleSections.value));

  /** Инструменты стоят отдельно от колонок, во всю ширину меню. */
  const toolSections = computed(() =>
    visibleSections.value.filter((section) => section.isTools),
  );

  watch(
    () => route.fullPath,
    () => {
      isOpened.value = false;
    },
  );
</script>

<template>
  <SidebarPopover
    v-model="isOpened"
    is-menu
  >
    <template #trigger="{ isOpened: isActive, toggle }">
      <HamburgerIcon
        :is-active="isActive"
        :aria-label="MENU_TOGGLE_LABEL"
        @click.left.exact.prevent="toggle"
      />
    </template>

    <template #default>
      <header class="flex items-center gap-4 px-6 py-4">
        <NuxtLink
          to="/"
          class="w-14 shrink-0"
        >
          <SiteLogo />
        </NuxtLink>

        <div class="flex min-w-0 flex-col gap-1">
          <span class="text-2xl leading-none font-semibold text-title">
            {{ MENU_SITE_TITLE }}
          </span>

          <span class="text-sm text-muted">{{ MENU_SITE_DESCRIPTION }}</span>
        </div>
      </header>

      <USeparator />

      <nav :class="$style.navigation">
        <div :class="$style.content">
          <div
            v-for="(columnSections, columnIndex) in columns"
            :key="columnIndex"
            :class="$style.column"
          >
            <MenuSection
              v-for="section in columnSections"
              :key="section.label"
              :label="section.label"
              :items="section.items"
            />
          </div>

          <USeparator :class="$style.separator" />

          <MenuSection
            v-for="section in toolSections"
            :key="section.label"
            :label="section.label"
            :items="section.items"
            is-wide
            :class="$style.tools"
          />
        </div>
      </nav>

      <USeparator />

      <MenuFooter />
    </template>
  </SidebarPopover>
</template>

<style lang="scss" module>
  // Колонки считаются от ширины самого меню, а не окна: меню уже окна
  .navigation {
    container-type: inline-size;
    padding: 16px 12px;

    @media (width >= 640px) {
      padding: 20px 24px 24px;
    }
  }

  // Четыре колонки в ряд, на планшете — две на два, на телефоне — одна
  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 24px 8px;

    @container (width >= 480px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @container (width >= 760px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  .column {
    display: flex;
    flex-direction: column;
    gap: 24px;

    // Колонки делят между собой общие ряды сетки, поэтому заголовки соседних
    // разделов стоят на одной линии, сколько бы пунктов ни было выше
    @container (width >= 480px) {
      display: grid;
      grid-row: span 2;
      grid-template-rows: subgrid;
      align-items: start;

      // Единственный раздел колонки занимает оба ряда и не растягивает первый
      > :only-child {
        grid-row: span 2;
      }
    }

    // На телефоне инструменты поднимаются сразу под разделы справочника
    // (первые три колонки), чтобы до них не приходилось листать в самый низ
    @container (width < 480px) {
      &:nth-child(n + 4) {
        order: 1;
      }
    }
  }

  .separator,
  .tools {
    grid-column: 1 / -1;
  }

  // В одной колонке инструменты стоят между разделами, черта им не нужна
  .separator {
    @container (width < 480px) {
      display: none;
    }
  }
</style>
