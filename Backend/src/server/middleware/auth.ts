import { AuthService, JWTPayload } from "@/lib/auth";
import redisClient from "@/lib/redis";
import { Request, Response, NextFunction } from "express";

declare global {
    namespace Express {
        interface Request {
            user?: JWTPayload;
        }
    }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = AuthService.extractTokenFromHeader(req.headers.authorization);
        if (!token) {
            return res.status(401).json({ message: 'Access token required' });
        }
        // Check if token is blacklisted in Redis
        const isBlacklisted = await redisClient.get(`blacklist:${token}`);
        if (isBlacklisted) {
            return res.status(401).json({ message: 'Token has been revoked' });
        }
        const decoded = AuthService.verifyToken(token);
        req.user = decoded;
        return next();
    } catch (error) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

