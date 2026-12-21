import { AppDataSource } from "@/db";
import { User } from "@/db/entities/User";
import { AuthService } from "@/lib/auth";
import passwordHash from "@/lib/password-hash";

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface LoginResponse {
    token: string;
    user: {
        id: string;
    };
}

export class AuthenticationService {
    static async login(credentials: LoginCredentials): Promise<LoginResponse> {
        const { email, password } = credentials;
        
        const user = await AppDataSource.getRepository(User)
            .createQueryBuilder("user")
            .where("user.email = :id", { id: email })
            .addSelect("user.passwordHash")
            .getOne();

        if (!user) {
            throw new Error('Invalid email or password');
        }

        if (!await this.verifyPassword(password, user.passwordHash)) {
            throw new Error('Invalid email or password');
        }

        return this.createAuthResponse(user);
    }

    private static async verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
        try {
            return await passwordHash.verify(plainPassword, hashedPassword);
        } catch {
            return false;
        }
    }

    private static createAuthResponse(
        user: { id: string; email: string }, 
    ): LoginResponse {
        const token = AuthService.generateToken({
            userId: user.id,
            email: user.email,
        });

        return {
            token,
            user: {
                id: user.id,
            }
        };
    }
}
