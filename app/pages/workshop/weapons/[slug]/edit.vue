<script setup lang="ts">
  import { useWorkshopEditPage } from '~workshop/composables';
  import { WorkshopEditFrame } from '~workshop/entry-state';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import {
    fetchReferenceEntry,
    parseWorkshopWeapon,
    WEAPON_EDITOR_TEXT,
    WEAPONS_REFERENCE_PATH,
    WEAPONS_WORKSHOP_KEY,
    WorkshopImageType,
  } from '~workshop/model';
  import { WeaponEditor } from '~workshop/weapons';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: WEAPON_EDITOR_TEXT.editTitle,
    robots: 'noindex, nofollow',
  });

  const {
    entry,
    isLoading,
    isNotFound,
    isError,
    version,
    reload,
    handleSaved,
  } = useWorkshopEditPage({
    sectionKey: WEAPONS_WORKSHOP_KEY,
    fetchEntry: (slug) =>
      fetchReferenceEntry(`${WEAPONS_REFERENCE_PATH}/${slug}`),
    parse: parseWorkshopWeapon,
  });
</script>

<template>
  <WorkshopEditorLayout
    :title="WEAPON_EDITOR_TEXT.editTitle"
    :section-key="WEAPONS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <WorkshopEditFrame
          :api-section="WEAPONS_WORKSHOP_KEY"
          :entry-id="entry?.id"
          :image-type="WorkshopImageType.WEAPON"
          :version="version"
          :is-loading="isLoading"
          :is-not-found="isNotFound"
          :is-error="isError"
          @reload="reload"
        >
          <WeaponEditor
            v-if="entry"
            :key="version"
            :weapon="entry"
            @saved="handleSaved"
          />
        </WorkshopEditFrame>
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
