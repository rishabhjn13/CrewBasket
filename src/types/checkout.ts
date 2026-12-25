import { Address, AddressType } from "./address";
type Step = 1 | 2 | 3 | 4;
type DeliveryId = "instant" | "scheduled";
type PayMethod = "upi" | "card" | "cod";

interface Order {
  id: string;
  eta: string;
  total: number;
  itemCount: number;
  paymentLabel: string;
  deliveryLabel: string;
  address: Address;
}

interface AddressFormState {
  type: AddressType;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export type { Step, DeliveryId, PayMethod };
export type { Order, AddressFormState };
