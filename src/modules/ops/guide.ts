import type { HelpArticle } from '../help/types'

/**
 * The staff guide (/ops/guide): how Kedak runs NFC cards, activation codes and staff sign-in.
 * Same block format as the public help center (HelpArticleBody renders both); staff only, so it
 * can describe the factory file and the ops tools. Keep labels in sync with the Ops screens.
 */
export interface GuideSection {
  title: string
  icon: string
  articles: HelpArticle[]
}

const UPDATED = '2026-12-04'

export const OPS_GUIDE: GuideSection[] = [
  {
    title: 'NFC cards',
    icon: 'pi pi-credit-card',
    articles: [
      {
        slug: 'how-cards-work',
        title: 'How Kedak NFC cards work',
        summary:
          'Every card has a tap link, a serial and an activation code. Knowing which is which answers most card questions.',
        updated: UPDATED,
        body: [
          {
            type: 'p',
            text: 'Kedak creates three values for every card when someone on the team generates a batch. Each does a different job, and only the serial is printed on the card itself.',
          },
          { type: 'h', text: 'The three values' },
          {
            type: 'list',
            items: [
              '**Tap link** (on the chip): a long private link like `kedak.site/c/…`. The factory writes it onto the NFC chip. It never changes, so the card keeps working when the owner switches profiles or changes their username.',
              '**Serial** (printed on the card): looks like `KD-4F2A-9C7X`. It identifies the card for support. It is not secret, and it can’t activate or open a card.',
              '**Activation code** (printed on the packaging): looks like `ABCD-EFGH-JKMN`. It lets a customer add the card to their account without tapping it. It works once.',
            ],
          },
          {
            type: 'warning',
            text: 'Kedak shows the tap link and activation code **only once**, in the factory file, and stores only scrambled versions. Nobody at Kedak can look up a card’s code later. If a customer loses it, see **When activation doesn’t work**.',
          },
          { type: 'h', text: 'A card’s life' },
          {
            type: 'steps',
            items: [
              'Staff generate a batch in **NFC cards** and send the factory file to the factory.',
              'The factory writes each tap link onto a chip, prints the serial on the card, and prints the activation code (with the serial) on that card’s packaging.',
              'The card waits in stock as **Unclaimed**. A tap shows “This card isn’t active yet”.',
              'Ops sends it to a customer with their shop order.',
              'The customer claims it by tapping it while signed in, or by entering the activation code. It becomes **Active** and opens the profile they chose.',
            ],
          },
          { type: 'h', text: 'Card statuses in Ops' },
          {
            type: 'list',
            items: [
              '**Unclaimed:** in stock, no owner. Only these can be claimed.',
              '**Active:** has an owner and opens one of their profiles.',
              '**Unassigned:** has an owner but opens no profile yet.',
              '**Lost:** reported lost. A tap shows a “card reported lost” page.',
              '**Deactivated:** switched off. A tap opens nothing until it is reactivated.',
            ],
          },
          { type: 'go', to: 'ops-cards', label: 'Open NFC cards' },
        ],
        related: ['make-a-batch', 'customer-activation'],
      },
      {
        slug: 'make-a-batch',
        title: 'Make a batch of cards',
        summary: 'Generate serials, tap links and activation codes, then send the factory file.',
        updated: UPDATED,
        body: [
          {
            type: 'steps',
            items: [
              'Open **NFC cards** and select **Generate cards**.',
              'Enter how many cards (up to 500 a batch), a **Batch name** such as `Dec 2026 run`, the **Finish**, and notes if you like.',
              'Select **Generate**. The factory CSV downloads straight away. If it didn’t, select **Download factory CSV** before you close the window.',
              'Send the file to the factory over a private channel and check that they received it.',
            ],
          },
          {
            type: 'p',
            text: 'The file has one row per card, with the columns `serial`, `finish`, `batch`, `tap_url` and `activation_code`.',
          },
          { type: 'h', text: 'What the factory does with each row' },
          {
            type: 'list',
            items: [
              'Writes `tap_url` onto the card’s NFC chip.',
              'Prints `serial` on the card.',
              'Prints `activation_code` and `serial` on the packaging for **that same card**, for example on a sticker inside the box. A code in the wrong box belongs to a different card.',
            ],
          },
          {
            type: 'warning',
            text: 'The factory file is the only copy of the tap links and codes, and anyone who has it could claim the cards in stock. Don’t forward it or leave it in shared folders. Delete your copy once the factory has encoded the batch.',
          },
          { type: 'h', text: 'Check a sample' },
          {
            type: 'p',
            text: 'When the batch arrives, sign in to Kedak Connect on your phone and tap one card. You should see “Add this card to your account” with its serial. Select **Not now** so the card stays in stock.',
          },
          { type: 'h', text: 'If something went wrong' },
          {
            type: 'p',
            text: 'File lost before encoding, or a chip that won’t read? Open the card and use **Regenerate link and code**. The old link and code stop working, so the chip must be encoded again with the new link and the new code printed. This only works for unclaimed cards in stock.',
          },
          {
            type: 'note',
            text: 'Any staff role can generate cards, including production. Only admins can delete a card, and only one that was never claimed.',
          },
          { type: 'go', to: 'ops-cards', label: 'Open NFC cards' },
        ],
        related: ['how-cards-work', 'ship-a-card'],
      },
      {
        slug: 'ship-a-card',
        title: 'Send a card with a shop order',
        summary:
          'The customer orders any card. Ops picks one from stock, puts its details in the package and, when possible, adds it to their account before delivery.',
        updated: UPDATED,
        body: [
          {
            type: 'p',
            text: 'Customers just order a card of the finish they want. They never need a serial or an activation code to order. A card isn’t tied to an order until ops picks one, so any **Unclaimed** card of the right finish can go to any customer.',
          },
          { type: 'h', text: 'Once payment is confirmed' },
          {
            type: 'steps',
            items: [
              'Take a card of the right finish from stock, in its own packaging.',
              'Check that the serial on the card matches the serial on the packaging, and that the activation code is in the package.',
              'If the buyer already has a Kedak Connect account (same email as the order), open the card in **NFC cards**, select **Reassign to account**, choose their account and give a reason, such as the order number. The card then shows in their **Smart cards** before it arrives.',
              'Open the order in **Shop orders**. Under **Advance status**, add the card serial to **Internal note**, for example `Card KD-4F2A-9C7X`. Marking it dispatched also needs the tracking number.',
            ],
          },
          {
            type: 'p',
            text: 'A card added to their account is ready on delivery: they only choose which profile it opens. A buyer without an account activates the card on delivery, by tapping it or with the code in the package.',
          },
          {
            type: 'note',
            text: 'The account shows the card and its serial, never the activation code. Kedak keeps only a scrambled copy of each code, so the code exists only on the packaging.',
          },
          {
            type: 'tip',
            text: 'The serial on the order is what lets support help later. If the customer loses the activation code, find their card from the order and use **Reassign to account**.',
          },
          { type: 'go', to: 'ops-shop-orders', label: 'Open Shop orders' },
          { type: 'go', to: 'ops-cards', label: 'Open NFC cards' },
        ],
        related: ['customer-activation', 'activation-problems'],
      },
      {
        slug: 'customer-activation',
        title: 'How a customer signs up and activates a card',
        summary: 'What to tell a customer: create an account, then tap the card or enter its code.',
        updated: UPDATED,
        body: [
          {
            type: 'p',
            text: 'If ops already added the card to their account before delivery, they skip step 2: the card is in **Smart cards** and they only choose the profile it opens.',
          },
          { type: 'h', text: 'Step 1: create an account' },
          {
            type: 'steps',
            items: [
              'Go to `kedak.site/signup`.',
              'Select **Continue with Google**, or enter **Full name**, **Email address** and a password, then **Create account**.',
              'Use the same email as their Kedak shop account, so orders and cards stay together.',
            ],
          },
          { type: 'h', text: 'Step 2, option A: tap the card' },
          {
            type: 'p',
            text: 'This is the easiest way, and **no code is needed**: holding the card is the proof.',
          },
          {
            type: 'steps',
            items: [
              'On a phone with NFC turned on, sign in to Kedak Connect in the browser.',
              'Hold the card to the back of the phone (near the top on an iPhone). A page opens.',
              'Under **Opens profile**, choose the profile the card should open, then select **Activate card**.',
            ],
          },
          {
            type: 'p',
            text: 'Tapped before signing in? The page says “This card isn’t active yet” with **Sign in to activate** and **Create an account**. After signing in, they come straight back to the card.',
          },
          { type: 'h', text: 'Step 2, option B: enter the activation code' },
          {
            type: 'p',
            text: 'For a phone without NFC, or a computer.',
          },
          {
            type: 'steps',
            items: [
              'Sign in and open **Smart cards**.',
              'Under **Register a card**, enter the **Activation code** from the packaging, like `ABCD-EFGH-JKMN`. Spaces, dashes and capitals don’t matter.',
              'Choose the profile under **Opens profile** and select **Register card**. The card appears in **My cards** as Active.',
            ],
          },
          {
            type: 'note',
            text: 'Once activated, a tap opens their profile for anyone, with no app needed. They can change the profile at any time in **Smart cards**. Customers can read the same steps in the help center under Smart cards.',
          },
        ],
        related: ['activation-problems', 'how-cards-work'],
      },
      {
        slug: 'activation-problems',
        title: 'When activation doesn’t work',
        summary:
          'Lost codes, rejected codes and cards that won’t claim, and what to do about each.',
        updated: UPDATED,
        body: [
          { type: 'h', text: 'First, find the card' },
          {
            type: 'steps',
            items: [
              'Ask for the serial printed on the card (`KD-XXXX-XXXX`), or find it in the order’s internal note.',
              'Search for it in **NFC cards** and open it. **Activation code** says **Not used yet**, **Card claimed** or **None (claim by tap only)**, and **Owner and profile** shows who has it.',
            ],
          },
          { type: 'h', text: '“I lost the activation code”' },
          {
            type: 'list',
            items: [
              'Best: ask them to sign in on their phone and tap the card. **No code is needed.**',
              'No NFC phone? Open the card, select **Reassign to account**, choose their account and give a reason. The card is theirs at once, and nothing on the chip changes.',
            ],
          },
          {
            type: 'warning',
            text: 'Don’t use **Regenerate link and code** for a card that has already been sent. It changes the link on the chip too, so the card stops working until it is encoded again.',
          },
          { type: 'h', text: '“This code doesn’t match a card ready to register”' },
          {
            type: 'p',
            text: 'Customers see this same message for every failed code, on purpose, so nobody can probe for codes. Check these in order:',
          },
          {
            type: 'list',
            items: [
              '**A typo:** codes never contain 0, 1, O, I or L. Ask them to read it out a character at a time.',
              '**The serial instead of the code:** the serial (`KD-…`, on the card) can’t activate a card. The code is on the packaging.',
              '**Already used:** if the card says **Card claimed**, check the owner. Often the customer already claimed it by tapping, sometimes on another account (for example Google instead of email and password).',
              '**Lost or deactivated:** those cards can’t be claimed. If the card should be sold, **Reactivate** it first.',
              '**Mixed-up packaging:** if the code belongs to a different card, use **Reassign to account** on the card they actually hold, found by its serial.',
            ],
          },
          { type: 'h', text: '“Too many attempts to add a card”' },
          {
            type: 'p',
            text: 'After 10 failed attempts on one account (or 30 from one network) within an hour, adding cards pauses for an hour. They can wait, or you can use **Reassign to account**.',
          },
          { type: 'h', text: 'A tap says the card can’t be added' },
          {
            type: 'p',
            text: 'A signed-in customer who taps sees “This card isn’t active yet. It can’t be added to your account” when the card already has an owner or is lost or deactivated. Open it in **NFC cards** to see which.',
          },
          { type: 'go', to: 'ops-cards', label: 'Open NFC cards' },
          { type: 'go', to: 'ops-accounts', label: 'Open Accounts' },
        ],
        related: ['lost-and-second-hand', 'customer-activation'],
      },
      {
        slug: 'lost-and-second-hand',
        title: 'Lost, returned and second-hand cards',
        summary: 'Switch a card off, take it back from its owner, or pass it to someone else.',
        updated: UPDATED,
        body: [
          {
            type: 'p',
            text: 'Open the card in **NFC cards**. Its **Actions** section offers what your role can do.',
          },
          {
            type: 'list',
            items: [
              '**Mark lost:** a tap shows the “card reported lost” page. Use it when an owner reports a lost or stolen card.',
              '**Deactivate:** a tap opens nothing.',
              '**Reactivate:** undoes either of those.',
              '**Release from owner:** removes the owner, profile and tap count, and puts the card back in stock. A reason is required.',
              '**Reassign to account:** moves the card straight to another account, for example a colleague taking over. If that account manages a team’s cards, the card joins the team.',
              '**Delete card** (admins only): only for cards that were never claimed, such as mis-encoded stock.',
            ],
          },
          {
            type: 'note',
            text: 'The activation code is cleared the first time a card is claimed. A released card can be claimed again only by tapping, or given to someone with **Reassign to account**.',
          },
          {
            type: 'p',
            text: 'Owners can mark their own cards lost, deactivate or reactivate them in **Smart cards**, so a customer doesn’t need to contact us for that.',
          },
          {
            type: 'note',
            text: 'Production staff can only change cards in stock (no owner). Release and reassign are for ops and admins. Every action appears in the card’s **Status history** and in the **Audit log**.',
          },
          { type: 'go', to: 'ops-cards', label: 'Open NFC cards' },
          { type: 'go', to: 'ops-audit', label: 'Open the Audit log' },
        ],
        related: ['activation-problems', 'how-cards-work'],
      },
    ],
  },
  {
    title: 'Your staff account',
    icon: 'pi pi-shield',
    articles: [
      {
        slug: 'staff-sign-in',
        title: 'Staff sign-in and two-step codes',
        summary: 'Sign in with your staff email, then enter a code from your authenticator app.',
        updated: UPDATED,
        body: [
          {
            type: 'steps',
            items: [
              'Sign in at `kedak.site/login` with your staff email.',
              'Open Ops. The first time, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password or similar) and enter the 6-digit code it shows.',
              'Save the 8 recovery codes in a password manager. Each one works once.',
              'From then on, Ops asks for a code at each new sign-in, and again after 12 hours.',
            ],
          },
          {
            type: 'note',
            text: 'Lost your phone? Enter a recovery code instead of the 6-digit code. Out of recovery codes? Ask an admin to reset your authenticator.',
          },
          { type: 'h', text: 'What each role sees' },
          {
            type: 'list',
            items: [
              '**Production:** NFC cards only, and changes only to cards in stock.',
              '**Ops:** customers, shop, NFC cards, legal pages and the audit log.',
              '**Admin:** everything ops sees, plus plans and features and deleting cards.',
            ],
          },
        ],
        related: ['how-cards-work'],
      },
    ],
  },
]

export interface GuideEntry {
  section: GuideSection
  article: HelpArticle
}

export const GUIDE_ENTRIES: GuideEntry[] = OPS_GUIDE.flatMap((section) =>
  section.articles.map((article) => ({ section, article })),
)

export function findGuideEntry(slug: string): GuideEntry | undefined {
  return GUIDE_ENTRIES.find((entry) => entry.article.slug === slug)
}
