<script setup lang="ts">
  import { useWorkshopEditPage } from '~workshop/composables';
  import { WorkshopEditFrame } from '~workshop/entry-state';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { GodEditor } from '~workshop/gods';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import {
    fetchWorkshopEntry,
    GOD_EDITOR_TEXT,
    GODS_WORKSHOP_KEY,
    parseWorkshopGod,
    WorkshopImageType,
  } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: GOD_EDITOR_TEXT.editTitle,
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
    sectionKey: GODS_WORKSHOP_KEY,
    fetchEntry: (slug) => fetchWorkshopEntry(GODS_WORKSHOP_KEY, slug),
    parse: parseWorkshopGod,
    isLowercaseSlug: true,
  });
</script>

<template>
  <WorkshopEditorLayout
    :title="GOD_EDITOR_TEXT.editTitle"
    :section-key="GODS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <WorkshopEditFrame
          :api-section="GODS_WORKSHOP_KEY"
          :entry-id="entry?.id"
          :image-type="WorkshopImageType.GOD"
          :version="version"
          :is-loading="isLoading"
          :is-not-found="isNotFound"
          :is-error="isError"
          @reload="reload"
        >
          <GodEditor
            v-if="entry"
            :key="version"
            :god="entry"
            @saved="handleSaved"
          />
        </WorkshopEditFrame>
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
