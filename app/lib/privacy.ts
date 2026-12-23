/**
 * Bua's privacy policy, as plain words with no screen code, so the same text can be shown in the app and on a web page.
 * It describes what the app does today: accounts, check-ins and friends are kept online (Supabase); the rest stays on
 * the phone. DRAFT: written to match the code, and needs a person's review before the app is published.
 */

/** Where privacy questions go. Set in .env.local, so nobody's own address sits in the public repo. */
export const PRIVACY_EMAIL: string = process.env.EXPO_PUBLIC_PRIVACY_EMAIL ?? "";

/** The day the policy was last changed, as it is printed. */
export const PRIVACY_UPDATED = "23 December 2026";

export const PRIVACY_SUMMARY = {
  title: "Your account is online, the rest stays on your phone",
  body: "With an account, Bua keeps your name, email, check-ins and friends on its server. Your quiz, streak and settings stay on this phone. As a guest, your progress stays on this phone.",
};

export type PolicySection = {
  title: string;
  /** Paragraphs, read in order. */
  text?: string[];
  /** A short list shown under the paragraphs. */
  points?: string[];
};

export const PRIVACY_SECTIONS: PolicySection[] = [
  {
    title: "What Bua keeps online",
    text: ["If you create an account, these are stored with Supabase, the service that runs Bua's database and sign-in:"],
    points: [
      "Your email address, and your password in scrambled form",
      "Your name and friend code",
      "Your check-ins: the place, the time, and the location your phone gave when you tapped Check in",
      "Your XP, county stamps and badges from check-ins",
      "Your friends and friend requests",
      "Any report you send about a place",
    ],
  },
  {
    title: "What stays on this phone",
    points: [
      "Your quiz results, streak, streak freezes and the words you collected",
      "Your @handle, home county and settings",
      "Your cheers and circles",
    ],
  },
  {
    title: "Location",
    text: [
      "Bua asks for your location the first time you tap Check in, and sends it to the server to confirm you are at the place. If you have allowed it, Bua also reads your location while the app is open to sort places by distance. That stays on your phone. Bua never reads your location in the background, and never shows it to other players.",
    ],
  },
  {
    title: "What friends can see",
    text: ["People you accept as friends see your name, your check-in XP, and how many places and counties you have visited. They don't see where or when you checked in."],
  },
  {
    title: "What Bua doesn't collect",
    points: ["No contacts or phone number", "No camera, microphone or photos", "No adverts or tracking"],
  },
  {
    title: "Sharing",
    text: [
      "When you share a card, your friend code or a circle invite, Bua hands it to the app you pick, such as Messages or WhatsApp. From there it is covered by that app's own privacy policy.",
    ],
  },
  {
    title: "Reminders",
    text: ["The daily reminder switch saves your choice only. This version of Bua doesn't send notifications."],
  },
  {
    title: "Deleting your data",
    text: [
      "Delete account on your profile erases your online account and everything Bua saved on this phone, and it can't be brought back. Removing the app clears the phone but not your online account, so delete the account first.",
      "If your phone backs itself up to iCloud or Google, that backup may include Bua's saved journey. Apple or Google look after it under your own account.",
    ],
  },
  {
    title: "Changes to this policy",
    text: [
      "The date at the top shows when this policy last changed.",
    ],
  },
];
