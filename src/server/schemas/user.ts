import { z } from "zod";

export const CreateUserSchema = z.object({
    email: z.string().email(),
    password: z.string(),
    name: z.string(),
    dateOfBirth: z
        .string()
        .date()
        .transform((date) => new Date(date))
});
