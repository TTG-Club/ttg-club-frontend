<script setup lang="ts">
  import { CharacterSheetEditor } from '~character-sheet/sheet';

  definePageMeta({ layout: 'section' });

  // Лист по секретной ссылке открыт и гостю, но поисковикам он не нужен
  useSeoMeta({ robots: 'noindex, nofollow' });

  const route = useRoute();

  const token = computed(() => {
    const { token: param } = route.params;

    return typeof param === 'string' && param ? param : '';
  });
</script>

<template>
  <ClientOnly>
    <CharacterSheetEditor :share-token="token" />
  </ClientOnly>
</template>
