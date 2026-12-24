// A holiday stores one date; a range on the Add form becomes one holiday per day.

/** One holiday body per day from the form's date to `to` (inclusive), same time and reason. */
export function holidayDays(values: Record<string, unknown>, to: string): Record<string, unknown>[] {
  const [from = "", time = "09:00"] = String(values.date ?? "").split("T");
  if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || to <= from) return [values];
  const out: Record<string, unknown>[] = [];
  for (let day = new Date(`${from}T00:00:00Z`); day.toISOString().slice(0, 10) <= to; day.setUTCDate(day.getUTCDate() + 1)) {
    out.push({ ...values, date: `${day.toISOString().slice(0, 10)}T${time}` });
  }
  return out;
}
