import "dotenv/config";

export enum EnvName {
    DEVELOPMENT = "development",
    STAGING = "staging",
    PRODUCTION = "production",
    LOCAL = "local",
    TEST = "test",
}

class Envs {
    private static instance: Envs;
    private missingKeys: string[] = [];

    public readonly DOCKER_BUILD: boolean = this.getBool("DOCKER_BUILD", false);
    public readonly PORT: number = this.getInt("PORT", 3001);
    public readonly DATABASE_URL: string = this.getString(
        "DATABASE_URL",
        "postgres://thesis-service:thesis-service@localhost:5431/thesis-service",
    );
    public readonly REDIS_URL: string = this.getString(
        "REDIS_URL",
        "redis://localhost:6381",
    );
    public readonly ENCRYPTION_SECRET_IV: string = this.getString(
        "ENCRYPTION_SECRET_IV",
        "your_secret",
    );
    public readonly ENCRYPTION_SECRET_KEY: string = this.getString(
        "ENCRYPTION_SECRET_KEY",
        "your_secret",
    );
    public readonly FRONTEND_URL: string = this.getString(
        "FRONTEND_URL",
        "http://localhost:5173",
    );
    public readonly BACKEND_BASE_URL: string = this.getString(
        "BACKEND_BASE_URL",
        `http://localhost:${this.PORT}`,
    );
    public readonly NODE_ENV: string = this.getString(
        "NODE_ENV",
        EnvName.LOCAL,
    );
    public readonly LOGDNA_KEY: string = this.getString("LOGDNA_KEY", "");

    public readonly OPENAI_API_KEY: string = this.getString("OPENAI_API_KEY", "");
    public readonly OPENAI_BASE_URL: string = this.getString("OPENAI_BASE_URL", "https://api.openai.com/v1");
    
    public readonly ANTHROPIC_API_KEY: string = this.getString("ANTHROPIC_API_KEY", "");
    public readonly ANTHROPIC_BASE_URL: string = this.getString("ANTHROPIC_BASE_URL", "https://api.anthropic.com");

    public readonly QDRANT_URL: string = this.getString("QDRANT_URL", "http://localhost:6333");
    public readonly QDRANT_API_KEY: string = this.getString("QDRANT_API_KEY", "");
    
    public readonly JWT_SECRET: string = this.getString("JWT_SECRET", "changeme_jwt_secret");
    public readonly INTERNAL_WEBHOOK_SECRET: string = this.getString(
        "INTERNAL_WEBHOOK_SECRET",
        "changeme_internal_webhook_secret",
    );
    public readonly OMMIT_BAML_LOGS: boolean = this.getBool("OMMIT_BAML_LOGS", false);
    
    private constructor() {
        if (this.NODE_ENV === EnvName.LOCAL) {
            return;
        }
        this.missingKeys = [];
        this.validateConfig();
    }

    private validateConfig(): void {
        if (this.missingKeys.length > 0) {
            throw new Error(
                `Missing environment variables: ${this.missingKeys.join(", ")}`,
            );
        }
    }

    public static getInstance(): Envs {
        if (!Envs.instance) {
            Envs.instance = new Envs();
        }
        return Envs.instance;
    }

    // Computed properties for environment checks
    public get isLocal(): boolean {
        return this.NODE_ENV === EnvName.LOCAL;
    }

    public get isDev(): boolean {
        return this.NODE_ENV === EnvName.DEVELOPMENT;
    }

    public get isProd(): boolean {
        return this.NODE_ENV === EnvName.PRODUCTION;
    }

    private checkFallback(key: string) {
        if (!this.isLocal) {
            const val = process.env[key];
            if (!val) {
                this.missingKeys.push(key);
            }
        }
    }
    private getString(key: string, fallback: string): string {
        this.checkFallback(key);
        return process.env[key] || fallback;
    }

    private getInt(key: string, fallback: number): number {
        this.checkFallback(key);
        const val = process.env[key];
        if (val === undefined) return fallback;
        const parsed = parseInt(val, 10);
        return isNaN(parsed) ? fallback : parsed;
    }

    private getBool(key: string, fallback: boolean): boolean {
        this.checkFallback(key);
        const val = process.env[key];
        if (val === undefined) return fallback;

        return val.toLowerCase() === "true";
    }
}

export const envs = Envs.getInstance();
