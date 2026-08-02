export function formatUsd(amount: number): string {
  if (amount > 0 && amount < 0.0001) {
    return `$${amount.toExponential(2)}`;
  }
  return `$${amount.toFixed(6)}`;
}
