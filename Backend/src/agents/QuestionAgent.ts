import { b } from "@/baml/baml_client";
import { convertQuestionAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { AppDataSource } from "@/db";
import { ChatQuestion } from "@/db/entities/ChatQuestion";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";
import {
    QuestionGradeLabel,
    QuestionStatus,
    QuestionType,
} from "@/helpers/types";
import { In } from "typeorm";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_SELECTION_POOL = 5;
const RECENT_ATTEMPT_LIMIT = 5;

type RankedQuestion = {
    eligible: boolean;
    question: Question;
    score: number;
};

class QuestionAgent {

    async generate(question: Question, profile: Profile): Promise<string> {
        
        const bamlInput = convertQuestionAgentToBaml(question, profile);

        const bamlResponse = await b.QuestionAgentRequest(bamlInput);

        return bamlResponse;
    }


    async handleRequest(chatId: string, profileId: string, topics: string[] | null, questionTypes: QuestionType[] | null): Promise<string> {
        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: { 
                id: profileId 
            } 
        });
        if (!profile) {
            throw new Error("Profile not found");
        }

        const candidateQuestions = await AppDataSource.getRepository(Question).find({
            where: {
                ...(topics && { topic: In(topics) }),
                ...(questionTypes && { type: In(questionTypes) }),
            },
            order: {
                difficultyLevel: "ASC",
                createdAt: "ASC",
            },
        });
        if (candidateQuestions.length === 0) {
            throw new Error("Question not found");
        }

        const [questionAttempts, recentAttempts] = await Promise.all([
            this.getAttemptsForCandidateQuestions(profile.userId, candidateQuestions.map((question) => question.id)),
            this.getRecentAttempts(profile.userId),
        ]);

        const rankedQuestions = this.rankQuestions(
            candidateQuestions,
            questionAttempts,
            recentAttempts,
            profile,
            questionTypes,
        );
        const selectedQuestion = this.pickQuestion(rankedQuestions);
        const answer = await this.generate(selectedQuestion, profile);
        const closedAt = new Date();

        await AppDataSource.getRepository(ChatQuestion).update({
            chatId,
            status: QuestionStatus.PENDING,
        }, {
            status: QuestionStatus.SKIPPED,
            answeredAt: closedAt,
        });

        await AppDataSource.getRepository(ChatQuestion).insert({
            chatId: chatId,
            questionId: selectedQuestion.id,
            status: QuestionStatus.PENDING,
        });

        return answer;
    }

    private async getAttemptsForCandidateQuestions(
        userId: string,
        questionIds: string[],
    ): Promise<ChatQuestion[]> {
        if (questionIds.length === 0) {
            return [];
        }

        return AppDataSource.getRepository(ChatQuestion)
            .createQueryBuilder("chatQuestion")
            .innerJoin("chatQuestion.chat", "chat")
            .innerJoinAndSelect("chatQuestion.question", "question")
            .where("chat.userId = :userId", { userId })
            .andWhere("chatQuestion.questionId IN (:...questionIds)", { questionIds })
            .orderBy("chatQuestion.createdAt", "DESC")
            .getMany();
    }

    private async getRecentAttempts(userId: string): Promise<ChatQuestion[]> {
        return AppDataSource.getRepository(ChatQuestion)
            .createQueryBuilder("chatQuestion")
            .innerJoin("chatQuestion.chat", "chat")
            .innerJoinAndSelect("chatQuestion.question", "question")
            .where("chat.userId = :userId", { userId })
            .orderBy("chatQuestion.createdAt", "DESC")
            .take(RECENT_ATTEMPT_LIMIT)
            .getMany();
    }

    private rankQuestions(
        candidateQuestions: Question[],
        questionAttempts: ChatQuestion[],
        recentAttempts: ChatQuestion[],
        profile: Profile,
        questionTypes: QuestionType[] | null,
    ): RankedQuestion[] {
        const attemptsByQuestionId = new Map<string, ChatQuestion[]>();
        const shouldBalanceQuestionTypes = !questionTypes || questionTypes.length > 1;

        for (const attempt of questionAttempts) {
            const attempts = attemptsByQuestionId.get(attempt.questionId) ?? [];
            attempts.push(attempt);
            attemptsByQuestionId.set(attempt.questionId, attempts);
        }

        // Transparent scoring keeps the selection explainable and easy to tune.
        return candidateQuestions
            .map((question) => {
                const attempts = attemptsByQuestionId.get(question.id) ?? [];
                const lastAttempt = attempts[0];
                const targetDifficulty = this.getTargetDifficulty(profile, question.topic);
                const recentExactRepeatPenalty = recentAttempts.some(
                    (attempt) => attempt.questionId === question.id,
                )
                    ? 25
                    : 0;
                const recentSameTopicCount = recentAttempts.filter(
                    (attempt) => attempt.question?.topic === question.topic,
                ).length;
                const recentSameTypeCount = shouldBalanceQuestionTypes
                    ? recentAttempts.filter(
                        (attempt) => attempt.question?.type === question.type,
                    ).length
                    : 0;

                let score = 100;
                score += attempts.length === 0 ? 50 : 0;
                score += this.getWeakTopicBonus(profile, question.topic);
                score -= Math.abs(question.difficultyLevel - targetDifficulty) * 12;
                score -= Math.min(attempts.length, 4) * 12;
                score -= recentExactRepeatPenalty;
                score -= recentSameTopicCount * 6;
                score -= recentSameTypeCount * 10;

                if (lastAttempt) {
                    const ageDays = this.getAgeInDays(this.getAttemptReferenceDate(lastAttempt));
                    score += this.getReviewBonus(lastAttempt, ageDays);
                }

                return {
                    eligible: this.isEligibleForReuse(lastAttempt),
                    question,
                    score,
                };
            })
            .sort((left, right) => right.score - left.score);
    }

    private pickQuestion(rankedQuestions: RankedQuestion[]): Question {
        if (rankedQuestions.length === 0) {
            throw new Error("Question not found");
        }

        const eligibleQuestions = rankedQuestions.filter((question) => question.eligible);
        const selectionPool = (eligibleQuestions.length > 0 ? eligibleQuestions : rankedQuestions)
            .slice(0, Math.min(MAX_SELECTION_POOL, rankedQuestions.length));

        let roll = Math.random() * selectionPool
            .reduce((total, _, index) => total + (selectionPool.length - index), 0);

        for (let index = 0; index < selectionPool.length; index += 1) {
            roll -= selectionPool.length - index;
            if (roll <= 0) {
                return selectionPool[index]!.question;
            }
        }

        return selectionPool[0]!.question;
    }

    private isEligibleForReuse(lastAttempt?: ChatQuestion): boolean {
        if (!lastAttempt) {
            return true;
        }

        const ageDays = this.getAgeInDays(this.getAttemptReferenceDate(lastAttempt));

        if (lastAttempt.status === QuestionStatus.PENDING) {
            return ageDays >= 7;
        }

        switch (lastAttempt.gradeLabel) {
            case QuestionGradeLabel.INCORRECT:
                return ageDays >= 3;
            case QuestionGradeLabel.PARTIAL:
                return ageDays >= 5;
            case QuestionGradeLabel.CORRECT:
                return ageDays >= 14;
            default:
                return ageDays >= 7;
        }
    }

    private getReviewBonus(lastAttempt: ChatQuestion, ageDays: number): number {
        if (lastAttempt.status === QuestionStatus.PENDING) {
            return -35;
        }

        switch (lastAttempt.gradeLabel) {
            case QuestionGradeLabel.INCORRECT:
                return 35 + Math.min(ageDays, 30) / 2;
            case QuestionGradeLabel.PARTIAL:
                return 20 + Math.min(ageDays, 21) / 3;
            case QuestionGradeLabel.CORRECT:
                return -10;
            default:
                return -5;
        }
    }

    private getTargetDifficulty(profile: Profile, topic: string): number {
        const topicLevel = profile.topicLevels?.[topic];
        const baseLevel = typeof topicLevel === "number" ? topicLevel : profile.globalLevel;
        return Math.max(1, Math.min(5, baseLevel));
    }

    private getWeakTopicBonus(profile: Profile, topic: string): number {
        const topicLevel = profile.topicLevels?.[topic];
        if (typeof topicLevel !== "number") {
            return 0;
        }

        if (topicLevel <= 2) {
            return 18;
        }
        if (topicLevel === 3) {
            return 8;
        }

        return 0;
    }

    private getAttemptReferenceDate(attempt: ChatQuestion): Date {
        return attempt.gradedAt ?? attempt.answeredAt ?? attempt.createdAt;
    }

    private getAgeInDays(date: Date): number {
        return Math.floor((Date.now() - date.getTime()) / DAY_IN_MS);
    }

}

export default new QuestionAgent();
