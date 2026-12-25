import { AddressType } from "@/types/address";
import { AddressFormState, DeliveryId, Step } from "@/types/checkout";

const FREE_DELIVERY_THRESHOLD = 499;
const DELIVERY_FEE = 29;

const DELIVERY: Record<DeliveryId, { label: string; desc: string }> = {
  instant: {
    label: "Instant delivery",
    desc: "Arrives in about 10 to 15 minutes",
  },
  scheduled: {
    label: "Scheduled delivery",
    desc: "Pick a time slot that suits you",
  },
};

const SLOTS = [
  "Today, 6 PM to 8 PM",
  "Today, 8 PM to 10 PM",
  "Tomorrow, 8 AM to 10 AM",
  "Tomorrow, 6 PM to 8 PM",
];

const COUPONS: Record<
  string,
  { kind: "percent" | "shipping"; value: number; title: string; desc: string }
> = {
  SAVE10: {
    kind: "percent",
    value: 10,
    title: "10% off",
    desc: "On your entire order",
  },
  WELCOME5: {
    kind: "percent",
    value: 5,
    title: "5% off",
    desc: "For first-time orders",
  },
  FREEDEL: {
    kind: "shipping",
    value: 0,
    title: "Free instant delivery",
    desc: "No delivery fee on any order value",
  },
};

const STEPS = ["Delivery", "Review", "Payment", "Confirmation"];

const STEP_COPY: Record<Step, { title: string; sub: string }> = {
  1: {
    title: "Delivery details",
    sub: "Choose where to deliver and how fast you want it.",
  },
  2: {
    title: "Offers and order summary",
    sub: "Apply a coupon and check your order before paying.",
  },
  3: { title: "Payment", sub: "Choose how you want to pay." },
  4: {
    title: "Order confirmed",
    sub: "Thank you. Your order has been placed.",
  },
};

const ADDRESS_TYPES: AddressType[] = ["Home", "Work", "Other"];

const EMPTY_FORM: AddressFormState = {
  type: "Home",
  name: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
};

export {
  FREE_DELIVERY_THRESHOLD,
  DELIVERY_FEE,
  DELIVERY,
  SLOTS,
  COUPONS,
  STEPS,
  STEP_COPY,
  ADDRESS_TYPES,
  EMPTY_FORM,
};
