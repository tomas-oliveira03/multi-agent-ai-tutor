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

export const UpdateUserProfileSchema = z.object({
    name: z.string().optional(),
    dateOfBirth: z
        .string()
        .date()
        .transform((date) => new Date(date))
        .optional()
}).refine(
    (data) => data.name !== undefined || data.dateOfBirth !== undefined,
    {
        message: "At least one field must be provided",
    }
);

export const ChangePasswordSchema = z.object({
    currentPassword: z.string(),
    newPassword: z.string(),
});
