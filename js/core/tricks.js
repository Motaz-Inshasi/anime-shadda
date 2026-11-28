// قواعد اللمّة المشتركة بين الطرنيب والتركس.

// لازم تلحق الشكل إذا معك منه، وإلا أي ورقة.
export function followSuitCards(hand, trick) {
  if (!trick.length) return hand.slice();
  const lead = trick[0].card.s;
  const same = hand.filter((c) => c.s === lead);
  return same.length ? same : hand.slice();
}

// الفايز باللمّة: أعلى طرنيب إذا انلعب، وإلا أعلى ورقة من الشكل اللي انلعب أول.
export function trickWinner(trick, trump = null) {
  const lead = trick[0].card.s;
  let best = trick[0];
  for (const p of trick.slice(1)) {
    const c = p.card, b = best.card;
    const beats = trump && c.s === trump
      ? b.s !== trump || c.r > b.r
      : b.s !== trump && c.s === lead && c.r > b.r && b.s === lead;
    if (beats) best = p;
  }
  return best.seat;
}
