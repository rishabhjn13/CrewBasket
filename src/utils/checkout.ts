import type { Address } from "@/types/address";

const inr = (n: number) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const fmtCard = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(.{4})/g, "$1 ")
    .trim();
const fmtExpiry = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
const makeOrderId = () =>
  `ORD-${Math.floor(10000000 + Math.random() * 90000000)}`;
/** "Flat 4, Lake View" + optional line 2 on one line */
const streetLine = (a: Address) =>
  [a.addressLine1, a.addressLine2].filter(Boolean).join(", ");

export { fmtCard, fmtExpiry, inr, makeOrderId, streetLine };
