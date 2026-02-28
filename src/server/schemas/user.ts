import { z } from "zod";

export const CreateUserSchema = z.object({
    email: z.string().email(),
    password: z.string(),
    name: z.string(),
    dateOfBirth: z.string().refine((date) => {
        const parsedDate = Date.parse(date);
        return !isNaN(parsedDate);
    }).transform((date) => new Date(date))
});
