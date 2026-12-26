// Circuit assigns the costume independently of the gameplay roster slot.
export const opponentIds = [
  'kahuna', 'mimic', 'streamer', 'blackout', 'unc-brace', 'unc-afro',
  'unc-towel', 'landlord', 'ren', 'rin', 'specs',
] as const;
export type OpponentId = typeof opponentIds[number];
