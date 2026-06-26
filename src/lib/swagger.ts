import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { envs } from '@/config';
import { CreateChatSchema } from '@/server/schemas/chat';
import { CreateMessageSchema } from '@/server/schemas/message';
import { ActionType, Detail, SenderType, Style, Tone } from '@/helpers/types';
import { ChangePasswordSchema, LoginUserSchema, RegisterUserSchema, UpdateUserProfileSchema } from '@/server/schemas/auth';

// Must be called before any .openapi() usage
extendZodWithOpenApi(z);

// ─── Registry ────────────────────────────────────────────────────────────────
const registry = new OpenAPIRegistry();

// Security scheme
registry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Enter JWT token obtained from /auth/login',
});

// ─── Reusable component schemas ───────────────────────────────────────────────
const ErrorResponseSchema = z.object({
    message: z.string(),
});

const ValidationErrorResponseSchema = z.object({
    message: z.string(),
    errors: z.array(z.any()),
});

const UserResponseSchema = z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    name: z.string(),
    dateOfBirth: z.string().date().openapi({ example: '2000-01-01' }),
    createdAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
    updatedAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
});

const ChatResponseSchema = z.object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
    previewText: z.string(),
    createdAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
    updatedAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
});

const MessageResponseSchema = z.object({
    id: z.string().uuid(),
    senderType: z.nativeEnum(SenderType),
    content: z.string(),
    createdAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
});

const MessageQueuedResponseSchema = z.object({
    jobId: z.string(),
    status: z.literal('queued'),
    studentMessage: z.object({
        id: z.string().uuid(),
        content: z.string(),
        createdAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
    }),
});

const ChatWithMessagesResponseSchema = ChatResponseSchema.extend({
    messages: z.array(MessageResponseSchema),
});

const ProfileHistoryResponseSchema = z.object({
    id: z.string().uuid(),
    globalLevel: z.number().int(),
    confidence: z.number().int(),
    topicLevels: z.record(z.string(), z.number().int()),
    strengths: z.array(z.string()),
    difficulties: z.array(z.string()),
    preferedStyle: z.nativeEnum(Style),
    preferedDetail: z.nativeEnum(Detail),
    preferedTone: z.nativeEnum(Tone),
    summary: z.string(),
    createdAt: z.string().openapi({ example: '2024-01-01T00:00:00.000Z' }),
});

const OrchestratorTestResponseSchema = z.object({
    chatId: z.string().uuid(),
    result: z.nativeEnum(ActionType),
});
const GraderTestResponseSchema = z.object({
    chatId: z.string().uuid(),
    result: z.string(),
});

// Helper param schemas
const userIdParam = z.object({ userId: z.string().uuid().openapi({ example: 'user-uuid' }) });
const chatIdParam = z.object({ chatId: z.string().uuid().openapi({ example: 'chat-uuid' }) });
const ExplanationTestResponseSchema = z.object({
    profileId: z.string().uuid(),
    chatId: z.string().uuid(),
    result: z.string(),
});
const QuestionTestResponseSchema = z.object({
    profileId: z.string().uuid(),
    result: z.string(),
});
const ProfilingTestResponseSchema = z.object({
    profileId: z.string().uuid(),
    chatId: z.string().uuid(),
});
const LoginResponseSchema = z.object({
    token: z.string(),
    user: UserResponseSchema,
});
const RegisterResponseSchema = z.object({
    message: z.string(),
});
const MessageResponseOnlySchema = z.object({
    message: z.string(),
});

// ─── Health ───────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'get',
    path: '/health',
    tags: ['Health'],
    summary: 'Health check',
    responses: {
        200: {
            description: 'Server is healthy',
            content: {
                'application/json': {
                    schema: z.object({
                        status: z.string(),
                        timestamp: z.string(),
                        uptime: z.number(),
                    }),
                },
            },
        },
    },
});

// ─── Auth ─────────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'post',
    path: '/auth/login',
    tags: ['Auth'],
    summary: 'Login user',
    request: {
        body: {
            content: {
                'application/json': {
                    schema: LoginUserSchema,
                },
            },
        },
    },
    responses: {
        200: {
            description: 'Login successful',
            content: {
                'application/json': {
                    schema: LoginResponseSchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        401: {
            description: 'Invalid credentials',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/auth/register',
    tags: ['Auth'],
    summary: 'Register user',
    request: {
        body: {
            content: {
                'application/json': {
                    schema: RegisterUserSchema,
                },
            },
        },
    },
    responses: {
        201: {
            description: 'User registered',
            content: {
                'application/json': {
                    schema: RegisterResponseSchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        409: {
            description: 'Email already exists',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'patch',
    path: '/auth/password',
    tags: ['Auth'],
    summary: 'Change authenticated user password',
    security: [{ bearerAuth: [] }],
    request: {
        body: {
            content: {
                'application/json': {
                    schema: ChangePasswordSchema,
                },
            },
        },
    },
    responses: {
        200: {
            description: 'Password updated',
            content: {
                'application/json': {
                    schema: MessageResponseOnlySchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        401: {
            description: 'Missing, invalid, or incorrect credentials',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/auth/logout',
    tags: ['Auth'],
    summary: 'Logout authenticated user',
    security: [{ bearerAuth: [] }],
    responses: {
        200: {
            description: 'Logout successful',
            content: {
                'application/json': {
                    schema: MessageResponseOnlySchema,
                },
            },
        },
        401: {
            description: 'Missing, invalid, expired, or revoked token',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Users ────────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'get',
    path: '/user',
    tags: ['User'],
    summary: 'List users',
    responses: {
        200: {
            description: 'List of users',
            content: {
                'application/json': {
                    schema: z.array(UserResponseSchema),
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/user/{userId}',
    tags: ['User'],
    summary: 'Get user by ID',
    request: { params: userIdParam },
    responses: {
        200: {
            description: 'User found',
            content: {
                'application/json': {
                    schema: UserResponseSchema,
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'put',
    path: '/user/{userId}',
    tags: ['User'],
    summary: 'Update user by ID',
    security: [{ bearerAuth: [] }],
    request: {
        params: userIdParam,
        body: {
            content: {
                'application/json': {
                    schema: UpdateUserProfileSchema,
                },
            },
        },
    },
    responses: {
        200: {
            description: 'User updated',
            content: {
                'application/json': {
                    schema: UserResponseSchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        401: {
            description: 'Missing or invalid token',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        403: {
            description: 'Forbidden',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Chats ────────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'get',
    path: '/chat/user/{userId}',
    tags: ['Chat'],
    summary: 'List chats by user',
    request: { params: userIdParam },
    responses: {
        200: {
            description: 'List of chats for user',
            content: {
                'application/json': {
                    schema: z.array(ChatResponseSchema),
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Profile ──────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'get',
    path: '/profile/user/{userId}/history',
    tags: ['Profile'],
    summary: 'List profile history by user',
    request: { params: userIdParam },
    responses: {
        200: {
            description: 'List of profile history entries for user',
            content: {
                'application/json': {
                    schema: z.array(ProfileHistoryResponseSchema),
                },
            },
        },
        404: {
            description: 'User not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/chat/{chatId}',
    tags: ['Chat'],
    summary: 'Get chat with messages',
    request: { params: chatIdParam },
    responses: {
        200: {
            description: 'Chat found',
            content: {
                'application/json': {
                    schema: ChatWithMessagesResponseSchema,
                },
            },
        },
        404: {
            description: 'Chat not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/chat',
    tags: ['Chat'],
    summary: 'Create chat',
    request: {
        body: {
            content: {
                'application/json': {
                    schema: CreateChatSchema,
                },
            },
        },
    },
    responses: {
        201: {
            description: 'Chat created',
            content: {
                'application/json': {
                    schema: ChatResponseSchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        409: {
            description: 'User does not exist',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/chat/message',
    tags: ['Chat'],
    summary: 'Queue a student message for async tutor processing',
    request: {
        body: {
            content: {
                'application/json': {
                    schema: CreateMessageSchema,
                },
            },
        },
    },
    responses: {
        202: {
            description: 'Student message stored and tutor response queued',
            content: {
                'application/json': {
                    schema: MessageQueuedResponseSchema,
                },
            },
        },
        400: {
            description: 'Validation error',
            content: {
                'application/json': {
                    schema: ValidationErrorResponseSchema,
                },
            },
        },
        404: {
            description: 'Chat or user not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Test ─────────────────────────────────────────────────────────────────────
registry.registerPath({
    method: 'post',
    path: '/test/orchestrator/{chatId}',
    tags: ['Test'],
    summary: 'Run orchestrator on recent chat history',
    request: { params: chatIdParam },
    responses: {
        200: {
            description: 'Orchestrator result',
            content: {
                'application/json': {
                    schema: OrchestratorTestResponseSchema,
                },
            },
        },
        404: {
            description: 'Chat not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/test/explanation/{userId}/{chatId}',
    tags: ['Test'],
    summary: 'Run explanation agent on recent chat history',
    request: { params: userIdParam.merge(chatIdParam) },
    responses: {
        200: {
            description: 'Explanation result',
            content: {
                'application/json': {
                    schema: ExplanationTestResponseSchema,
                },
            },
        },
        404: {
            description: 'Profile or chat not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/test/grader/{chatId}',
    tags: ['Test'],
    summary: 'Run grader agent on recent chat history',
    request: { params: chatIdParam },
    responses: {
        200: {
            description: 'Grader result',
            content: {
                'application/json': {
                    schema: GraderTestResponseSchema,
                },
            },
        },
        404: {
            description: 'Chat not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Test (Question Agent) ───────────────────────────────────────────────────
registry.registerPath({
    method: 'post',
    path: '/test/question/{userId}',
    tags: ['Test'],
    summary: 'Run question agent for a user profile',
    request: { params: userIdParam },
    responses: {
        200: {
            description: 'Question generated',
            content: {
                'application/json': {
                    schema: QuestionTestResponseSchema,
                },
            },
        },
        404: {
            description: 'User or profile not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Test (Profiling Agent) ──────────────────────────────────────────────────
registry.registerPath({
    method: 'post',
    path: '/test/profiling/{userId}/{chatId}',
    tags: ['Test'],
    summary: 'Run profiling agent on recent chat history and update profile',
    request: { params: userIdParam.merge(chatIdParam) },
    responses: {
        200: {
            description: 'Profile updated',
            content: {
                'application/json': {
                    schema: ProfilingTestResponseSchema,
                },
            },
        },
        404: {
            description: 'User, profile, or chat not found',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
        500: {
            description: 'Server error',
            content: {
                'application/json': {
                    schema: ErrorResponseSchema,
                },
            },
        },
    },
});

// ─── Spec generation ──────────────────────────────────────────────────────────
const generator = new OpenApiGeneratorV3(registry.definitions);

export const swaggerSpec = generator.generateDocument({
    openapi: '3.0.0',
    info: {
        title: 'CMBraga API',
        version: '1.0.0',
        description: 'API documentation for Afonsinho Backend',
    },
    servers: [
        {
            url: `http://localhost:${envs.PORT}/api`,
            description: 'Development server',
        },
    ],
    security: [{ bearerAuth: [] }],
});
