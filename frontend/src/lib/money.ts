const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** $12,500 */
export const money = (dollars: number) => whole.format(dollars);

/** $175K or $1.2M, for tight spaces. The exact figure has to be shown on pointing. */
export function shortMoney(dollars: number): string {
  const units: [number, string, number][] = [
    [1, "", 0],
    [1e3, "K", 0],
    [1e6, "M", 1],
    [1e9, "B", 1],
  ];
  for (const [size, letter, decimals] of units) {
    const figure = Number((dollars / size).toFixed(decimals));
    // 999,600 is $1M, not $1000K
    if (figure < 1000 || letter === "B") return `$${figure}${letter}`;
  }
  return money(dollars);
}

/** "1 deal" or "3 deals" */
export const plural = (count: number, word: string, many = `${word}s`) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? word : many}`;
