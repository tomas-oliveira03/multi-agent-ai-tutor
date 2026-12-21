import { z } from "zod";

export const CreateMessageSchema = z.object({
    chatId: z.string(),
    content: z.string(),
});
