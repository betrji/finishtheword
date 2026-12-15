// Offsets from the start of the result reveal. Shared by the score and
// visual beats, including when the sound is off.
export const dailyLeadInMs = 120;
const sixteenthMs = 125;
const victoryReleaseMs = 2620;

export function dailyReleaseMs(count: number) {
  return count >= 12 ? victoryReleaseMs : 995 + sixteenthMs * count;
}

export function dailyNoteMs(index: number, count: number) {
  if (count < 12) return 745 + sixteenthMs * index;
  if (index < 5) return dailyLeadInMs + sixteenthMs * 1.5 * index;
  if (index < 11) return dailyLeadInMs + 1000 + sixteenthMs * (index - 5);
  return victoryReleaseMs;
}
