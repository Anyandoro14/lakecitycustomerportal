import { z } from "zod";
import { ID_FILE_MAX_BYTES, MAX_OFFER_PEOPLE } from "../../../supabase/functions/_shared/offer-validation.ts";

export const offerPeopleCountSchema = z.number().int().min(1).max(MAX_OFFER_PEOPLE);

export const idDocumentSchema = z.object({
  storagePath: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  byteSize: z.number().int().positive().max(ID_FILE_MAX_BYTES),
});

export const offerPersonSchema = z.object({
  fullName: z.string().trim().min(3),
  documentType: z.enum(["national_id", "passport"]),
  issuingCountry: z.string().trim().length(2),
  idNumber: z.string().trim().min(1),
  nextOfKin: z.string().trim().min(3),
  idDocument: idDocumentSchema.nullable(),
});

export const offerDraftSchema = z.object({
  peopleCount: offerPeopleCountSchema,
  people: z.array(offerPersonSchema).min(1).max(MAX_OFFER_PEOPLE),
});

export { MAX_OFFER_PEOPLE };
