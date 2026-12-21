import { z } from "zod";

export const CreateChatSchema = z.object({
    userId: z.string(),
});



