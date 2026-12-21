import jwt, { JwtPayload } from 'jsonwebtoken';
import { envs } from '@/config';

export interface JWTPayload {
    userId: string;
    email: string;
    issuedAt?: number;
    expirationTime?: number;
}

interface RawJWTPayload extends JwtPayload {
    userId: string;
    email: string;
}

export class AuthService {

    static generateToken(payload: Omit<JWTPayload, 'issuedAt' | 'expirationTime'>): string {
        return jwt.sign(payload, envs.JWT_SECRET, { 
            expiresIn: "7d"
        });
    }

    static verifyToken(token: string): JWTPayload {
        try {
            const decoded = jwt.verify(token, envs.JWT_SECRET) as RawJWTPayload;
            return {
                userId: decoded.userId,
                email: decoded.email,
                issuedAt: decoded.iat,
                expirationTime: decoded.exp
            };
        } catch (error) {
            throw new Error('Invalid token');
        }
    }

    static extractTokenFromHeader(authHeader?: string): string | null {
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return null;
        }
        return authHeader.substring(7);
    }
}
