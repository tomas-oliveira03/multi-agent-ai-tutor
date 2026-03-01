import { z } from "zod";

export const LoginUserSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});


export const RegisterUserSchema = z.object({
    email: z.string().email(),
    password: z.string(),
    name: z.string(),
    dateOfBirth: z
        .string()
        .date()
        .transform((date) => new Date(date))
});
