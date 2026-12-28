export interface TourFlow {
  title: string;
  steps: string[];
}

export interface TourStep {
  path: string;
  title: string;
  what: string;
  can: string[];
  rules: string[];
  tip?: string;
  perm?: string;
  always?: boolean;
  flows?: TourFlow[];
}

/* Tour guide steps: one per sidebar page. Generated from the shared tour text. */
const STEPS: TourStep[] = [
  {
    path: "/dashboard",
    title: "Dashboard",
    what: "Your home screen: what needs you now, what you've earned and what to do next.",
    can: [
      "See your wallet balance, level and this month's earnings at a glance",
      "Pick up tasks you started but haven't finished before their time runs out",
      "Open tasks picked for you from your interests",
      "See work waiting for review and anything sent back to fix",
      "Jump to your wallet, stats and referrals in one tap",
    ],
    rules: [
      "A started task holds your place only until its time limit; after that the place goes back to other workers",
      "Work sent back to fix gets a fresh window of at least a day, with the reason shown",
      "If your account is on hold you can still withdraw, but can't take tasks until DailyHustle lifts it",
    ],
    tip: "Check the dashboard first each day: finish started tasks before taking new ones.",
    flows: [
      {
        title: "How you get paid for a task",
        steps: [
          "Start a task: this holds your place until its time limit. No money moves yet.",
          "Do every step and send your proof (one screenshot per link when there are several).",
          "The employer reviews it. If they don't by their deadline, it's approved for you automatically.",
          "Approved: the pay moves from DailyHustle's account, where the employer's money was held, into your wallet.",
          "Rejected: you see the reason. Fix it if it was sent back, or appeal once if you think it was wrong.",
          "A bonus from the employer goes straight into your wallet on top of the pay.",
        ],
      },
      {
        title: "How you take your money out",
        steps: [
          "Open Wallet and choose Withdraw.",
          "Pick an amount and one of your saved bank accounts (only the last 4 digits are shown).",
          "The amount leaves your wallet at once and shows as In progress.",
          "ID check not approved yet? The withdrawal waits as Held and goes out once it's approved.",
          "DailyHustle sends it to your bank by Paystack. Done shows when the bank confirms.",
          "If the bank refuses it, the money comes back to your wallet and you can withdraw again.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/tasks",
    title: "Tasks",
    what: "All the work you can do, with the pay shown before you start.",
    can: [
      "Some tasks list several links: do the task on every link and send one screenshot for each",
      "Filter by type: social, app downloads, surveys, reviews, AI data work, creative briefs and Special Tasks",
      "Open a task to see its steps, time limit, what proof is needed and the employer's record",
      "Start a task to hold your place, then send your proof before the time runs out",
      "Special Tasks: send several entries at once, then add more any time until you reach the limit",
      "Bundles: do two or three steps in order and get paid for each approved step",
      "Track everything you've sent under My submissions, and fix work that was sent back",
    ],
    rules: [
      "Do every step honestly with your own accounts; fake or copied proof is rejected and can get your account suspended",
      "The same screenshot or the same customer sent twice is flagged automatically",
      "Some tasks are only shown in certain countries or to certain workers",
    ],
    tip: "Read the instructions to the end before you start; most rejections come from a missed step.",
    flows: [
      {
        title: "Doing a task, start to finish",
        steps: [
          "Open a task and read the steps, time limit, proof needed and pay.",
          "Choose Start: your place is held until the time limit.",
          "Do every step with your own accounts. If several links are listed, do each one.",
          "Send your proof: one screenshot per link, or the answers asked for.",
          "Track it under My submissions: waiting, approved, sent back or rejected.",
          "Sent back: fix exactly what the reason says and send again before the new deadline.",
        ],
      },
      {
        title: "Special Tasks and bundles",
        steps: [
          "Special Tasks: send several entries at once and add more until you reach the limit.",
          "Each entry is checked; your first few may be paid after a short hold.",
          "Bundles: do the steps in order; each approved step is paid on its own.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/wallet",
    title: "Wallet",
    what: "Money from approved work lands here, ready to withdraw.",
    can: [
      "See your balance and what's waiting to be paid",
      "Withdraw to your bank account",
      "Buy airtime or data from your balance",
      "See withdrawals in progress, held or failed, with the reason",
      "Download a statement of your earnings",
    ],
    rules: [
      "Your ID check (KYC) must be approved before your first withdrawal; until then the withdrawal is held, not lost",
      "A failed withdrawal is returned to your wallet",
      "On Special Tasks, a new worker's first approved entries are paid after a short hold",
    ],
    tip: "Finish your ID check early so your first payout is never held.",
    flows: [
      {
        title: "Withdraw to your bank",
        steps: [
          "Finish your ID check in Settings first, so nothing is held.",
          "Choose Withdraw, enter the amount and pick your bank account.",
          "The amount leaves your wallet straight away and appears under Transactions as In progress.",
          "Paystack sends it to your bank; the status changes to Done.",
          "If Paystack is slow to answer, it stays In progress while we check with Paystack; it's never lost and never paid twice.",
          "Failed: the full amount returns to your wallet, with the reason. Check your bank details and try again.",
        ],
      },
      {
        title: "Airtime, data, electricity and TV",
        steps: [
          "Choose what to buy and enter the phone number, meter or card number.",
          "For data and TV, pick a bundle or package: the price is the provider's own.",
          "The amount leaves your wallet first.",
          "The provider is paid and you get it in seconds.",
          "If the provider refuses, the amount comes back to your wallet.",
        ],
      },
      {
        title: "Move earnings to your employer account",
        steps: [
          "If you also run campaigns with the same email, choose Move to my employer account.",
          "Enter the amount: it leaves your worker wallet and lands in your employer wallet.",
          "Use it to pay for your own campaigns. It can't be moved back.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/stats",
    title: "My stats",
    what: "How you're doing, and how to earn more.",
    can: [
      "See your level and what the next level unlocks",
      "Track earnings over time and where they came from",
      "Check your approval rate and how many tasks were sent back",
      "See your streak of approved tasks",
    ],
    rules: [
      "Your approval rate goes down with rejections, so quality matters more than speed",
      "Levels drop only for fraud, never for honest mistakes",
    ],
    tip: "A high approval rate opens better-paying tasks; take fewer tasks and do them well.",
    flows: [
      {
        title: "Moving up a level",
        steps: [
          "Each approved task counts towards your next level and streak.",
          "Rejections lower your approval rate, so check your proof before sending.",
          "A higher level and approval rate open better-paying tasks.",
          "Reach the streak target to unlock one withdrawal below the minimum.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/portfolio",
    title: "My portfolio",
    what: "Your best creative work (voice-overs, videos, photos, designs, writing) in one place.",
    can: [
      "See entries that employers chose and paid for",
      "Show your skills to employers looking for creators",
      "Remove anything you don't want shown",
    ],
    rules: [
      "Only work you're allowed to show appears; private client work stays private",
      "Voice and likeness files are kept privately and shown only through short-lived links",
    ],
    tip: "Keep your three strongest pieces at the top; employers decide quickly.",
    flows: [
      {
        title: "Building your portfolio",
        steps: [
          "Send entries to creative briefs (voice-overs, videos, photos, designs, writing).",
          "When an employer chooses and pays for your entry, it can appear here.",
          "Hide anything you don't want shown.",
          "Employers looking for creators can view it; your voice and likeness files stay private.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/notifications",
    title: "Notifications",
    what: "Messages about your work and money.",
    can: [
      "Approvals, rejections with reasons, and work sent back to fix",
      "Payouts sent, held or failed",
      "New tasks that match your interests",
      "Replies to your support tickets and appeals",
    ],
    rules: [
      "You can appeal a rejection you believe was wrong, once, within the time shown",
      "Read the reason before you redo work; it says exactly what to fix",
    ],
    tip: "Turn on push alerts so you hear about new tasks before the places fill up.",
    flows: [
      {
        title: "Acting on a notification",
        steps: [
          "Open the notification to go straight to the task, payment or ticket.",
          "Approved: the pay is already in your wallet.",
          "Sent back or rejected: read the reason, then fix it or appeal once within the time shown.",
          "Payout held or failed: follow the button to finish your ID check or check your bank details.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/referrals",
    title: "Referrals",
    what: "Earn from the people you invite.",
    can: [
      "Copy your referral code or link and share it",
      "Share a task as a link and earn when friends complete it",
      "See who joined with your code and what you earned from them",
    ],
    rules: [
      "You're paid when the people you invite get work approved, not just for signing up",
      "Inviting fake accounts or yourself breaks the rules and loses the rewards",
    ],
    tip: "Invite people who will actually do tasks; that's where referral earnings come from.",
    flows: [
      {
        title: "How referral rewards are paid",
        steps: [
          "Share your code or a task link.",
          "Your friend signs up and does tasks.",
          "Each time their work is approved, you earn 5% of what they were paid (₦75 on bank app download Special Tasks).",
          "DailyHustle pays it into your wallet from its own money. Signing up alone earns nothing.",
          "If DailyHustle's rewards budget is low at that moment, you get a message that it's on its way; it's paid in order as soon as the budget is topped up.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/messages",
    title: "Messages",
    what: "Write to DailyHustle and read our replies.",
    can: [
      "Start a message about a task, a payment or your account",
      "Read and answer messages from DailyHustle",
      "See new replies marked with a red number",
    ],
    rules: [
      "Only DailyHustle can message you directly; employers can't, and you can't message employers",
      "DailyHustle will never ask for your password, PIN or card details",
    ],
    tip: "Add the task name or payment reference; it gets sorted faster.",
    flows: [
      {
        title: "Getting help from DailyHustle",
        steps: [
          "Choose New message and pick what it's about: a task, a payment or your account.",
          "Add the task name or payment reference.",
          "DailyHustle replies here; a red number shows new replies.",
          "Employers can't message you and DailyHustle never asks for your password, PIN or card.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/support",
    title: "Support",
    what: "Help when something goes wrong.",
    can: [
      "Find answers to common questions",
      "Send a message to the DailyHustle team from here; the reply appears under Messages",
      "Or reach support on WhatsApp or email",
    ],
    rules: [
      "Never share your password, PIN or full card or bank details with anyone, including support",
      "Support will never ask you to pay to get your earnings",
    ],
    tip: "Add the task name or payment reference to your message; it gets solved faster.",
    flows: [
      {
        title: "Solving a problem",
        steps: [
          "Search the common questions first.",
          "Still stuck? Write in Messages, or use WhatsApp or email.",
          "Include the task name, the reference and a screenshot.",
          "Never pay anyone to release your earnings; DailyHustle never asks for that.",
        ],
      },
    ],
  },
  {
    path: "/dashboard/settings",
    title: "Settings",
    what: "Your account and how the app works for you.",
    can: [
      "Edit your profile and interests",
      "Add or change your bank account",
      "Finish your ID check (KYC)",
      "Change your password and turn on two-step sign-in",
      "Choose your alerts and your privacy choices, download your data or ask for it to be deleted",
    ],
    rules: [
      "Your data is handled under the Nigeria Data Protection Act; requests are answered within the time the law sets",
      "Bank details are shown only as the last 4 digits",
    ],
    tip: "Turn on two-step sign-in to protect your earnings.",
    flows: [
      {
        title: "Setting up to get paid",
        steps: [
          "Complete your profile and interests so the right tasks reach you.",
          "Add your bank account; it's checked with the bank and must match your ID name.",
          "Finish your ID check (KYC). If it's sent back, read the reason, fix it and send again.",
          "Turn on two-step sign-in to protect your earnings.",
        ],
      },
    ],
  },
];

export default STEPS;
