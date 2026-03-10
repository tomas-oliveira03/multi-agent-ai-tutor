import { b } from "@/baml/baml_client";
import type { StudentProfile } from "@/baml/baml_client";
import { convertProfilingAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";
import { convertProfilingAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { ProfileHistory } from "@/db/entities/ProfileHistory";


class ProfilingAgent {

    async generate(profile: Profile, chatHistory: Message[]) {

        const bamlInput = convertProfilingAgentToBaml(profile, chatHistory);

        const bamlResponse = await b.ProfilingAgentRequest(bamlInput);

        const parsedResponse = convertProfilingAgentFromBaml(bamlResponse);

        return parsedResponse;
    }

    async handleRequest(profileId: string, chatId: string): Promise<void> {
        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: {
                id: profileId
            }
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        const chatHistory = (await AppDataSource.getRepository(Message).find({
            where: {
                chatId: chatId
            },
            order: {
                createdAt: "DESC"
            },
            take: 10
        })).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());;
        if (chatHistory.length === 0) {
            throw new Error("Chat history not found");
        }

        const updatedProfile = await this.generate(profile, chatHistory);

        // if (updatedProfile.confidence < 50){
        //     return
        // }
        
        const safeGlobalLevel = this.safetyProfileCheck(profile.globalLevel, updatedProfile.globalLevel);
        const dateNow = new Date();

        await AppDataSource.getRepository(Profile).update(
            {
                id: profileId
            },
            {
                globalLevel: safeGlobalLevel,
                confidence: updatedProfile.confidence,
                topicLevels: updatedProfile.topicLevels,
                strengths: updatedProfile.strengths,
                difficulties: updatedProfile.difficulties,
                preferedStyle: updatedProfile.preferedStyle,
                preferedDetail: updatedProfile.preferedDetail,
                preferedTone: updatedProfile.preferedTone,
                summary: updatedProfile.summary,
                updatedAt: dateNow
            }
        );

        await AppDataSource.getRepository(ProfileHistory).insert({
            userId: profile.userId,
            globalLevel: safeGlobalLevel,
            confidence: updatedProfile.confidence,
            topicLevels: updatedProfile.topicLevels,
            strengths: updatedProfile.strengths,
            difficulties: updatedProfile.difficulties,
            preferedStyle: updatedProfile.preferedStyle,
            preferedDetail: updatedProfile.preferedDetail,
            preferedTone: updatedProfile.preferedTone,
            summary: updatedProfile.summary,
            createdAt: dateNow
        });
        

        return;
    }


    safetyProfileCheck(currentGlobalLevel: number, newGlobalLevel: number): number {
        if (newGlobalLevel < 1) {
            throw new Error("New global level is too low");
        }
        if (newGlobalLevel > 5) {
            throw new Error("New global level is too high");
        }

        if (Math.abs(newGlobalLevel - currentGlobalLevel) > 1) {
            if (newGlobalLevel > currentGlobalLevel) {
                return currentGlobalLevel + 1;
            } else {
                return currentGlobalLevel - 1;
            }
        }

        return newGlobalLevel;
    }

}

export default new ProfilingAgent();
