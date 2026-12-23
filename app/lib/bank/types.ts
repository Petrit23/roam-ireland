/** One question of the bank, as written down: its category, the one-sentence question and the fact shown after it. */
export type Raw = [category: string, question: string, fact: string];

/** A province's questions, listed under the county each one is answered with. */
export type Bank = Record<string, Raw[]>;
