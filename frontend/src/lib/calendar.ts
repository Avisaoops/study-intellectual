import {
  toGregorian,
  toJalaali,
  isValidJalaaliDate,
  jalaaliMonthLength,
} from "jalaali-js";
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) =>
  [String(y).padStart(4, "0"), pad(m), pad(d)].join("-");
export const ascii = (s: string) =>
  s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15));
export const persianDigits = (s: string) =>
  s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
export function jalali(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || y < 622 || y > 3798) return "";
  const { jy, jm, jd } = toJalaali(y, m, d);
  return iso(jy, jm, jd).replaceAll("-", "/");
}
export function fromJalali(text: string) {
  const value = ascii(text.trim());
  if (!/^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(value)) return "";
  const [y, m, d] = value.split(/[/-]/).map(Number);
  if (y < 1 || y > 3176 || !isValidJalaaliDate(y, m, d)) return "";
  const { gy, gm, gd } = toGregorian(y, m, d);
  return iso(gy, gm, gd);
}
export function monthDays(date: string, offset: number) {
  const [year, month] = jalali(date).split("/").map(Number);
  const index = year * 12 + month - 1 + offset;
  const y = Math.floor(index / 12),
    m = (index % 12) + 1;
  return Array.from({ length: jalaaliMonthLength(y, m) }, (_, i) =>
    fromJalali(iso(y, m, i + 1)),
  );
}
