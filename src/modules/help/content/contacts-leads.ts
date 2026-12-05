import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const contactsLeads: HelpArticle[] = [
  {
    slug: 'contact-exchange-form',
    title: 'Set up your contact exchange form',
    summary: 'Let visitors leave their details when they open your profile.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'The exchange form on your public profile lets someone share their details with you in return. Each submission arrives as a lead. It is included on every plan.',
      },
      {
        type: 'steps',
        items: [
          'Open **Leads** and look at **Your exchange form**.',
          'Choose **Configure form**. This opens the **Lead capture** tab of your profile.',
          'Choose which fields to ask for and edit the wording.',
          'Save and publish.',
        ],
      },
      {
        type: 'tip',
        text: 'Ask for as little as you can. A name and an email get far more replies than a long form.',
      },
      { type: 'go', to: 'leads', label: 'Go to Leads' },
    ],
    related: ['contacts-leads/work-through-leads', 'contacts-leads/save-lead-to-contacts'],
  },
  {
    slug: 'work-through-leads',
    title: 'Work through your leads',
    summary: 'Read messages, set a status and follow up.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'The **Leads** page is your inbox for exchange submissions. Use the status tabs to focus on what is new, and the profile filter if you have several profiles.',
      },
      {
        type: 'steps',
        items: [
          'Open a lead to read their **Message** and **Submitted details**.',
          'Use **Follow up** to open or create their contact.',
          'Set the **Status** so you remember where you are.',
          'Use **Delete lead** to remove one you do not want to keep.',
        ],
      },
      {
        type: 'note',
        text: 'Deleting asks you to confirm first. A deleted lead cannot be restored.',
      },
      { type: 'go', to: 'leads', label: 'Go to Leads' },
    ],
    related: ['contacts-leads/save-lead-to-contacts', 'contacts-leads/contact-exchange-form'],
  },
  {
    slug: 'save-lead-to-contacts',
    title: 'Save a lead to your contacts',
    summary: 'Turn a lead into a contact you can tag and add notes to.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Open the lead.',
          'In **Follow up**, choose **Save to contacts**.',
          'The lead becomes a contact. From then on, **Open contact** takes you to it.',
        ],
      },
      {
        type: 'p',
        text: 'Contacts remember where they came from: exchange, lead form, added by hand, card scan or import.',
      },
      { type: 'go', to: 'contacts', label: 'Go to Contacts' },
    ],
    related: ['contacts-leads/tags-and-notes', 'contacts-leads/add-contacts-by-hand'],
  },
  {
    slug: 'add-contacts-by-hand',
    title: 'Add and edit contacts by hand',
    summary: 'Add someone you met in person, and keep their details current.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Open **Contacts** and choose **Add contact**.',
          'Fill in what you know. A name is enough to start.',
          'Save. You can add tags and notes straight away.',
        ],
      },
      {
        type: 'p',
        text: 'Use the search box, the source filter and the sort menu to find people quickly. Select several contacts to tag or untag them together with the bulk bar.',
      },
      { type: 'go', to: 'contacts', label: 'Go to Contacts' },
    ],
    related: ['contacts-leads/tags-and-notes', 'contacts-leads/import-export-csv'],
  },
  {
    slug: 'scan-a-card',
    title: 'Scan a business card, badge or QR code',
    summary: 'Turn a paper card, an event badge or a QR code into a contact without typing.',
    updated: '2026-12-05',
    body: [
      {
        type: 'steps',
        items: [
          'Open **Contacts** and choose **Scan a card**, or open **QR code & link** and choose **Scan someone**.',
          'Choose **Take a photo** and photograph the card, badge or QR code. You can also choose an image you already have.',
          'Check the details we filled in, fix anything that was misread, and add tags.',
          'Choose **Save contact**. It appears in Contacts with the source **Card scan**.',
        ],
      },
      { type: 'h', text: 'What it reads' },
      {
        type: 'list',
        items: [
          '**QR codes** with contact details (vCard or MECARD) are read exactly. This is the most accurate option.',
          '**Printed cards and badges**: our AI card reader fills in the name, job title, company, email, phone, website and address.',
          '**Kedak profiles**: scanning someone’s Kedak QR code or card opens their profile, so you can save them with details that stay up to date.',
          '**Pasted text**: under **Paste text**, paste an email signature to fill in the form the same way.',
        ],
      },
      {
        type: 'tip',
        text: 'Lay the card flat in good light and fill the frame. If a badge has a QR code, include it in the photo.',
      },
      { type: 'h', text: 'AI scans each month' },
      {
        type: 'p',
        text: 'The Free plan includes **5 AI scans a month**; Pro and Team include **100** (per member on Team). QR codes with contact details and Kedak profiles don’t use an AI scan. The page shows how many you have left, and the allowance resets on the 1st of each month.',
      },
      {
        type: 'p',
        text: 'When your AI scans are used up, or the AI reader isn’t available, the card is read on your device instead. That works without an allowance but is less accurate, so check the details carefully. The first time, it downloads the reader (about 6 MB).',
      },
      {
        type: 'note',
        text: 'The photo is sent to our card reader to fill in the details, then discarded. It isn’t stored, and the reader doesn’t use it to train AI. Nothing is saved until you choose **Save contact**.',
      },
      { type: 'go', to: 'contact-scan', label: 'Scan a card' },
    ],
    related: ['contacts-leads/add-contacts-by-hand', 'contacts-leads/tags-and-notes'],
  },
  {
    slug: 'tags-and-notes',
    title: 'Organise with tags and private notes',
    summary: 'Group people by event, interest or follow-up, and remember the context.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Tags are coloured labels you create yourself. Notes are private, only you see them. Both are included on every plan.',
      },
      {
        type: 'steps',
        items: [
          'Open **Tags** and choose **Create tag**. Give it a name and a colour.',
          'Open a contact and add the tag, or select several contacts and use **Add tag** in the bulk bar.',
          'Add a private note to a contact to record where you met and what you agreed.',
        ],
      },
      {
        type: 'tip',
        text: 'Tag people by event (“Web Summit 2026”) rather than by vague labels. It makes follow-up easy.',
      },
      { type: 'go', to: 'tags', label: 'Go to Tags' },
    ],
    related: ['contacts-leads/save-lead-to-contacts', 'contacts-leads/import-export-csv'],
  },
  {
    slug: 'import-export-csv',
    title: 'Import and export contacts as CSV',
    summary: 'Move contacts in and out in bulk. Pro and Team.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'On **Contacts**, the **Import CSV** and **Export CSV** buttons move your list in bulk. They are part of Pro and Team.',
      },
      {
        type: 'steps',
        items: [
          'Open **Contacts**.',
          'Choose **Export CSV** to download your list, or **Import CSV** to add contacts from a file.',
          'Check the preview before importing.',
        ],
      },
      {
        type: 'note',
        text: 'Free accounts can hold up to 250 contacts. Pro and Team have no limit.',
      },
      { type: 'go', to: 'contacts', label: 'Go to Contacts' },
    ],
    related: ['plans-billing/limits-explained', 'contacts-leads/tags-and-notes'],
  },
  {
    slug: 'integrations',
    title: 'Connect Zapier, CRMs and webhooks',
    summary: 'Send new contacts to the tools you already use. Team plan.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'The **Integrations** page lists Zapier, HubSpot, Salesforce, Google, Outlook and webhooks. It is part of the Team plan.',
      },
      {
        type: 'note',
        text: 'Connecting an outside service needs the Kedak Connect server. In preview the page says so, rather than showing a connection that does not exist.',
      },
      { type: 'go', to: 'integrations', label: 'Go to Integrations' },
    ],
    related: ['plans-billing/checkout-and-the-api', 'plans-billing/compare-plans'],
  },
]
