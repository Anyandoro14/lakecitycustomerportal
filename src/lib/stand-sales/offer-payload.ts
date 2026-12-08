import {
  countryName,
  formatAddress,
  normalizedIdentityNumber,
  slicePeople,
  type OfferPersonInput,
  type StructuredAddress,
} from "../../../supabase/functions/_shared/offer-validation.ts";

export interface OfferStepValue {
  purchaserName: string;
  peopleCount: number;
  people: OfferPersonInput[];
  address: StructuredAddress;
  accepted: boolean;
  signature: string;
}

export function offerPayload(value: OfferStepValue) {
  const people = slicePeople(value.people, value.peopleCount).map((person, index) => ({
    ...person,
    fullName: index === 0 ? value.purchaserName : person.fullName,
    idNumber: normalizedIdentityNumber(person),
  }));
  return {
    peopleCount: people.length,
    people,
    addressParts: value.address,
    address: formatAddress(value.address),
    residentialCountry: countryName(value.address.country),
    idNumber: people[0]?.idNumber ?? "",
    nextOfKin: people[0]?.nextOfKin ?? "",
    signature: value.signature,
    accepted: value.accepted,
  };
}
