<script setup lang="ts">
import Button from 'primevue/button'
import BrandMark from '../../components/BrandMark.vue'
import TextLink from '../../components/TextLink.vue'
import { useAuthStore } from '../../stores/auth'

/** Final call to action band shared by the marketing pages. */
withDefaults(defineProps<{ title?: string; text?: string }>(), {
  title: 'Make your next introduction count.',
  text: 'Set up your profile in minutes. Pair it with a Kedak metal card whenever you’re ready.',
})

const auth = useAuthStore()
const SHOP_URL = 'https://kedak-card.netlify.app'
</script>

<template>
  <section class="mk-cta" aria-labelledby="mk-cta-title">
    <BrandMark class="mk-cta-mark" :size="40" />
    <h2 id="mk-cta-title" class="mk-title">{{ title }}</h2>
    <p class="mk-intro">{{ text }}</p>
    <div class="mk-actions is-center">
      <Button
        as="router-link"
        :to="auth.isSignedIn ? { name: 'dashboard' } : { name: 'signup' }"
        class="kedak-action mk-cta-button"
        :label="auth.isSignedIn ? 'Open your workspace' : 'Create your free profile'"
      />
      <TextLink v-if="auth.isSignedIn" :to="{ name: 'pricing' }">Compare plans</TextLink>
      <TextLink v-else :to="{ name: 'login' }">I already have an account</TextLink>
    </div>
    <p class="mk-cta-note">
      No Kedak card yet?
      <a :href="SHOP_URL" target="_blank" rel="noopener">Order one from the Kedak shop</a>
    </p>
  </section>
</template>
