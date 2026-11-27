<script setup lang="ts">
import { computed, ref } from 'vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { useCards } from '../../../queries/sharing'
import { errorMessage } from '../../../services/errors'
import type { CardStatus } from '../../../types/network'
import { formatNumber } from '../../../utils/format'
import CardRow from '../components/CardRow.vue'
import RegisterCardForm from '../components/RegisterCardForm.vue'
import { useCardAssignee } from '../composables/useCardAssignee'
import { CARD_STATUS, KEDAK_SHOP_URL } from '../utils/cards'

/** Smart cards: my Kedak NFC cards, their status and the profile each one opens. */
const cards = useCards()
const { describe, profiles } = useCardAssignee()

const sortedProfiles = computed(() =>
  [...(profiles.data.value ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
)

type Filter = 'all' | CardStatus
const filter = ref<Filter>('all')
const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: CARD_STATUS.active.label },
  { value: 'unassigned', label: CARD_STATUS.unassigned.label },
  { value: 'lost', label: CARD_STATUS.lost.label },
  { value: 'deactivated', label: CARD_STATUS.deactivated.label },
]

const all = computed(() => cards.data.value ?? [])
const countOf = (value: Filter) =>
  value === 'all' ? all.value.length : all.value.filter((card) => card.status === value).length
const visible = computed(() =>
  filter.value === 'all' ? all.value : all.value.filter((card) => card.status === filter.value),
)
const totalTaps = computed(() => all.value.reduce((sum, card) => sum + card.taps, 0))
const showRegister = ref(false)
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / SMART CARDS"
      title="Smart cards."
      intro="Your Kedak metal NFC cards. Choose which profile each card opens; no reprogramming needed."
    >
      <template #actions>
        <a
          :href="KEDAK_SHOP_URL"
          target="_blank"
          rel="noopener"
          class="text-link text-link--forward"
        >
          <span class="text-link-label">Order a Kedak card</span>
          <svg
            class="text-link-arrow"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </a>
      </template>
    </PageHeader>

    <NoticePanel
      v-if="cards.error.value"
      title="Your cards couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(cards.error.value) }}
    </NoticePanel>

    <div class="ops-stats connect-stats">
      <StatTile
        icon="pi pi-credit-card"
        label="Cards"
        :value="all.length"
        :loading="cards.isPending.value"
        :interactive="false"
      />
      <StatTile
        icon="pi pi-check-circle"
        label="Active"
        :value="countOf('active')"
        :loading="cards.isPending.value"
        :interactive="false"
      />
      <StatTile
        icon="pi pi-wifi"
        label="Total taps"
        :value="formatNumber(totalTaps)"
        :loading="cards.isPending.value"
        value-width="3ch"
        :interactive="false"
      />
    </div>

    <div class="order-layout sharing-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="cards-title">
          <div class="connect-card-head">
            <h2 id="cards-title">My cards</h2>
          </div>
          <div
            class="ops-tabs sharing-tabs nfc-tabs"
            role="tablist"
            aria-label="Filter cards by status"
          >
            <button
              v-for="option in filters"
              :key="option.value"
              type="button"
              role="tab"
              class="ops-tab"
              :class="{ 'is-active': filter === option.value }"
              :aria-selected="filter === option.value"
              @click="filter = option.value"
            >
              {{ option.label }}
              <span v-if="!cards.isPending.value" class="sharing-tab-count">{{
                countOf(option.value)
              }}</span>
            </button>
          </div>

          <ul v-if="cards.isPending.value" class="nfc-list">
            <SkeletonRows :rows="3" label="Loading cards"><CardRow loading /></SkeletonRows>
          </ul>
          <EmptyState
            v-else-if="!all.length"
            icon="pi pi-credit-card"
            title="No cards yet"
            text="Tap the Kedak card you received with your phone, or enter its activation code. No card yet? Order one from the Kedak shop."
          >
            <a
              :href="KEDAK_SHOP_URL"
              target="_blank"
              rel="noopener"
              class="text-link text-link--forward"
            >
              <span class="text-link-label">Order a Kedak card</span>
              <svg
                class="text-link-arrow"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </a>
          </EmptyState>
          <EmptyState
            v-else-if="!visible.length"
            icon="pi pi-filter"
            :title="`No ${CARD_STATUS[filter as CardStatus]?.label.toLowerCase() ?? ''} cards`"
            text="Try another status."
          />
          <ul v-else class="nfc-list">
            <CardRow
              v-for="card in visible"
              :key="card.id"
              :card="card"
              :assigned-to="describe(card)"
            />
          </ul>
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="register-title">
          <h2 id="register-title">Register a card</h2>
          <p class="settings-note sharing-note-flush">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <span
              >Got a new Kedak card? Add it here to choose the profile it opens and see its
              taps.</span
            >
          </p>
          <RegisterCardForm
            v-if="showRegister || (!cards.isPending.value && !all.length)"
            :profiles="sortedProfiles"
            :loading="profiles.isPending.value"
          />
          <button v-else type="button" class="person-action" @click="showRegister = true">
            <i class="pi pi-plus" aria-hidden="true"></i>
            <span>
              <strong>Register a card</strong>
              <small>Use the activation code on the packaging, or tap the card.</small>
            </span>
          </button>
        </section>

        <section class="info-card ops-panel" aria-labelledby="how-title">
          <h2 id="how-title">How smart cards work</h2>
          <ul class="sharing-list">
            <li>
              <i class="pi pi-lock" aria-hidden="true"></i> Each card holds a fixed Kedak link that
              never changes.
            </li>
            <li>
              <i class="pi pi-directions" aria-hidden="true"></i> That link redirects to the profile
              you choose here, so you can switch profiles any time.
            </li>
            <li>
              <i class="pi pi-chart-line" aria-hidden="true"></i> Every tap is counted and shows in
              Analytics as an NFC visit.
            </li>
            <li>
              <i class="pi pi-shield" aria-hidden="true"></i> Lost a card? Mark it lost so taps stop
              showing your profile.
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </main>
</template>
