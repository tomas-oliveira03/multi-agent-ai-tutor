import { b } from "@/baml/baml_client";
import type { RecentQuestionPerformance, StudentProfile } from "@/baml/baml_client";
import { convertProfilingAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";
import {
    convertProfilingAgentToBaml,
    convertRecentQuestionPerformanceToBaml,
} from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { ChatQuestion } from "@/db/entities/ChatQuestion";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { ProfileHistory } from "@/db/entities/ProfileHistory";
import {
    MemoryAgentName,
    QuestionGradeLabel,
    QuestionStatus,
} from "@/helpers/types";
import MemoryService from "@/server/services/MemoryService";


class ProfilingAgent {

    async generate(profile: Profile, chatHistory: Message[], recentQuestionPerformance: RecentQuestionPerformance[]) {

        const bamlInput = convertProfilingAgentToBaml(profile, chatHistory, recentQuestionPerformance);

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

        const chatHistory = await MemoryService.getRecentMessagesForAgent(chatId, MemoryAgentName.PROFILING);
        if (chatHistory.length === 0) {
            throw new Error("Chat history not found");
        }

        const recentQuestionPerformance = await this.getRecentQuestionPerformance(chatId, chatHistory);
        const updatedProfile = await this.generate(profile, chatHistory, recentQuestionPerformance);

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

    private async getRecentQuestionPerformance(chatId: string, chatHistory: Message[]): Promise<RecentQuestionPerformance[]> {
        if (chatHistory.length === 0) {
            return [];
        }

        const windowStart = chatHistory[0]!.createdAt.getTime();
        const windowEnd = chatHistory[chatHistory.length - 1]!.createdAt.getTime();

        const answeredQuestions = await AppDataSource.getRepository(ChatQuestion).find({
            where: {
                chatId,
                status: QuestionStatus.ANSWERED,
            },
            relations: {
                question: true,
            },
            order: {
                createdAt: "DESC",
            },
        });

        return answeredQuestions
            .filter((chatQuestion) => {
                if (
                    !chatQuestion.question ||
                    !chatQuestion.gradeLabel ||
                    !this.isProfileRelevantGrade(chatQuestion.gradeLabel)
                ) {
                    return false;
                }

                const referenceTime = (
                    chatQuestion.gradedAt ??
                    chatQuestion.answeredAt ??
                    chatQuestion.createdAt
                ).getTime();

                return referenceTime >= windowStart && referenceTime <= windowEnd;
            })
            .slice()
            .reverse()
            .map((chatQuestion) => convertRecentQuestionPerformanceToBaml({
                question: chatQuestion.question.content,
                topic: chatQuestion.question.topic,
                type: chatQuestion.question.type,
                grade: chatQuestion.gradeLabel!,
            }));
    }

    private isProfileRelevantGrade(
        gradeLabel: QuestionGradeLabel | null,
    ): gradeLabel is QuestionGradeLabel {
        return gradeLabel === QuestionGradeLabel.CORRECT
            || gradeLabel === QuestionGradeLabel.PARTIAL
            || gradeLabel === QuestionGradeLabel.INCORRECT;
    }

}

export default new ProfilingAgent();
