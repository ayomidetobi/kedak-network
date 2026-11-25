<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import PendingIntegration from '../../../components/PendingIntegration.vue'
import TextLink from '../../../components/TextLink.vue'
import { useAddToWallet } from '../../../queries/sharing'
import { errorMessage, isPending as isPendingError } from '../../../services/errors'
import type { WalletKind } from '../../../services/sharing'
import { profileUrl } from '../../../utils/format'
import ProfilePicker from '../components/ProfilePicker.vue'
import WalletBadge from '../components/WalletBadge.vue'
import WalletPassPreview from '../components/WalletPassPreview.vue'
import { useSelectedProfile } from '../composables/useSelectedProfile'
import { withSource } from '../utils/links'

/** Wallet passes: previews of the Apple and Google passes and the add buttons (server pending). */
const { profiles, profileId, profile, isPending, error } = useSelectedProfile()
const addToWallet = useAddToWallet()

const qrValue = computed(() =>
  profile.value ? withSource(profileUrl(profile.value.slug), 'wallet') : '',
)

const pending = ref<WalletKind | null>(null)
const failure = ref('')
const working = ref<WalletKind | null>(null)
watch(profileId, () => {
  pending.value = null
  failure.value = ''
})

async function add(kind: WalletKind) {
  if (!profileId.value) return
  working.value = kind
  failure.value = ''
  try {
    await addToWallet.mutateAsync({ kind, profileId: profileId.value })
  } catch (err) {
    if (isPendingError(err)) pending.value = kind
    else failure.value = errorMessage(err)
  } finally {
    working.value = null
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / WALLET"
      title="Wallet pass."
      intro="Keep your profile QR code in Apple Wallet or Google Wallet, ready to show at events without opening an app."
    />

    <NoticePanel
      v-if="error"
      title="Your profiles couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(error) }}
    </NoticePanel>

    <template v-else>
      <div class="sharing-toolbar">
        <ProfilePicker v-model="profileId" :profiles="profiles" :loading="isPending" />
      </div>

      <div class="wallet-grid">
        <section class="info-card ops-panel wallet-card" aria-labelledby="apple-title">
          <h2 id="apple-title">Apple Wallet</h2>
          <WalletPassPreview
            kind="apple"
            :profile="profile"
            :qr-value="qrValue"
            :loading="isPending"
          />
          <WalletBadge
            kind="apple"
            :loading="working === 'apple'"
            :disabled="!profile"
            @click="add('apple')"
          />
          <PendingIntegration
            v-if="pending === 'apple'"
            feature="Apple Wallet pass"
            doc="wallet-passes"
            compact
          >
            Adding to Apple Wallet needs a <strong>.pkpass</strong> file built and signed by the
            Kedak server: a <code>pass.json</code> with your details and QR code, the pass images, a
            <code>manifest.json</code> of file hashes and a signature made with Kedak’s Pass Type ID
            certificate and Apple’s WWDR certificate. An optional pass web service pushes updates
            when you edit your profile. Browsers can’t do this signing, so nothing was added.
          </PendingIntegration>
        </section>

        <section class="info-card ops-panel wallet-card" aria-labelledby="google-title">
          <h2 id="google-title">Google Wallet</h2>
          <WalletPassPreview
            kind="google"
            :profile="profile"
            :qr-value="qrValue"
            :loading="isPending"
          />
          <WalletBadge
            kind="google"
            :loading="working === 'google'"
            :disabled="!profile"
            @click="add('google')"
          />
          <PendingIntegration
            v-if="pending === 'google'"
            feature="Google Wallet pass"
            doc="wallet-passes"
            compact
          >
            Saving to Google Wallet needs a Google Wallet issuer account, a service account with the
            Wallet API, and a <strong>Generic pass class and object</strong> created for your
            profile. The server signs a JWT with the service account key and returns a “Save to
            Google Wallet” link. That key must never reach the browser, so nothing was added.
          </PendingIntegration>
        </section>
      </div>

      <p v-if="failure" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ failure }}
      </p>

      <div class="order-layout wallet-info">
        <section class="info-card ops-panel" aria-labelledby="wallet-what">
          <h2 id="wallet-what">What the pass shows</h2>
          <ul class="sharing-list">
            <li>
              <i class="pi pi-user" aria-hidden="true"></i> Your name, title, company and photo from
              the selected profile.
            </li>
            <li>
              <i class="pi pi-qrcode" aria-hidden="true"></i> A QR code to
              <code>/@{{ profile?.slug ?? 'username' }}?src=wallet</code>, counted as a wallet
              visit.
            </li>
            <li>
              <i class="pi pi-refresh" aria-hidden="true"></i> When you edit the profile, the pass
              updates on its own (Apple via the pass web service, Google via the pass object).
            </li>
          </ul>
          <p class="settings-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <span
              >Prefer a printable code for now?
              <TextLink :to="{ name: 'share', query: $route.query }"
                >Download your QR code</TextLink
              ></span
            >
          </p>
        </section>
      </div>
    </template>
  </main>
</template>
