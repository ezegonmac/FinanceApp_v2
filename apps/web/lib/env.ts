import { z } from "zod";

// An empty value in .env counts as not set.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET is required"),
  // AUT-008 These two only create the first administrator, on the first login
  // while no user exists. They can be removed afterwards.
  AUTH_USER_EMAIL: optional(
    z.string().email("AUTH_USER_EMAIL must be a valid email"),
  ),
  AUTH_USER_PASSWORD: optional(z.string()),
});

// AUT-001 Credential Login (configuration is validated when the module loads)
export const env = envSchema.parse(process.env);
