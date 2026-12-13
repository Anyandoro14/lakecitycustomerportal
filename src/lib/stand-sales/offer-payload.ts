import {
  countryName,
  formatAddress,
  slicePeople,
  type OfferPersonInput,
  type StructuredAddress,
} from "../../../supabase/functions/_shared/offer-validation.ts";
import { allTermsAccepted, termsPayload, type OfferTermsAcceptance } from "../../../supabase/functions/_shared/offer-terms.ts";

export interface OfferStepValue {
  purchaserName: string;
  peopleCount: number;
  people: OfferPersonInput[];
  address: StructuredAddress;
  /** The three explicit acknowledgements: fee, conditions 1 to 9, data protection. */
  terms: OfferTermsAcceptance;
  /** Free text, required. */
  sourceOfFunds: string;
  signature: string;
  /** Months of the instalment plan, shown in the conditions. Defaults to the 48-month plan. */
  installmentMonths?: number;
}

export function offerPayload(value: OfferStepValue) {
  const people = slicePeople(value.people, value.peopleCount).map((person, index) => ({
    ...person,
    fullName: index === 0 ? value.purchaserName : person.fullName,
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
    accepted: allTermsAccepted(value.terms),
    sourceOfFunds: value.sourceOfFunds.trim(),
    terms: termsPayload(value.terms, value.installmentMonths),
  };
}
