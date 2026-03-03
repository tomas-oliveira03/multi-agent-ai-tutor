import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { envs } from '@/config';
import { JwtPayload } from '@/server/middleware/auth';
import { logger } from '@/lib/logger';
import jwt from "jsonwebtoken";
import { WebSocketMessage } from '@/helpers/websocket-types';
import { webSocketEvents } from './WebSocketEvents';

class WebSocketManager {
    private connections: Map<string, WebSocket> = new Map();
    private wss: WebSocketServer | null = null;

    // Initialize WebSocket server attached to the HTTP server with JWT authentication
    initialize(server: http.Server): void {
        this.wss = new WebSocketServer({ noServer: true });

        server.on('upgrade', (req, socket, head) => {
            const urlStr = `http://localhost${req.url ?? '/'}`;
            let url: URL;
            try {
                url = new URL(urlStr);
            } catch {
                socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
                socket.destroy();
                return;
            }

            const token = url.searchParams.get('token');
            if (!token) {
                logger.websocket('WebSocket upgrade rejected: missing token');
                socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
                socket.destroy();
                return;
            }

            let decoded: JwtPayload;
            try {
                decoded = jwt.verify(token, envs.JWT_SECRET) as JwtPayload;
            } catch {
                logger.websocket('WebSocket upgrade rejected: invalid or expired token');
                socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
                socket.destroy();
                return;
            }

            this.wss!.handleUpgrade(req, socket, head, (ws) => {
                this.connectUser(decoded.userId, ws);
            });
        });

        logger.info('WebSocket server initialized');
    }

    // Graceful shutdown
    close(): void {
        this.connections.forEach((ws, userId) => {
            ws.close(1001, 'Server shutting down');
            logger.websocket(`Closing connection for user ${userId} (server shutdown)`);
        });
        this.connections.clear();
        this.wss?.close(() => {
            logger.info('WebSocket server closed');
        });
        this.wss = null;
    }

    private connectUser(userId: string, ws: WebSocket): void {
        if (this.connections.has(userId)) {
            const existingWs = this.connections.get(userId);
            if (existingWs && existingWs.readyState === WebSocket.OPEN) {
                existingWs.close(1000, 'New connection established');
                logger.websocket(`Closed existing connection for user ${userId}`);
            }
        }

        this.connections.set(userId, ws);
        logger.websocket(`User ${userId} connected. Total connections: ${this.connections.size}`);

        ws.on('close', () => {
            this.connections.delete(userId);
            logger.websocket(`User ${userId} disconnected. Total connections: ${this.connections.size}`);
        });

        ws.on('error', (error: Error) => {
            logger.error(`WebSocket error for user ${userId}:`, error);
            this.connections.delete(userId);
        });

        webSocketEvents.userConnectedToWebsocket(userId);
    }

    // Send a message to a specific user
    sendToUser(userId: string, message: WebSocketMessage): boolean {
        const ws = this.connections.get(userId);

        if (!ws || ws.readyState !== WebSocket.OPEN) {
            logger.websocket(`Cannot send to user ${userId}: connection not open`);
            return false;
        }

        try {
            ws.send(JSON.stringify(message));
            logger.websocket(`Sent "${message.event}" to user ${userId}`);
            return true;
        } catch (error) {
            logger.error(`Error sending message to user ${userId}:`, error);
            return false;
        }
    }

    // Broadcast to all connected users
    broadcast(message: WebSocketMessage, excludeUserId?: string): void {
        this.connections.forEach((_, userId) => {
            if (userId !== excludeUserId) {
                this.sendToUser(userId, message);
            }
        });
    }

    // Check if user is connected
    isUserConnected(userId: string): boolean {
        const ws = this.connections.get(userId);
        return ws !== undefined && ws.readyState === WebSocket.OPEN;
    }

    // Get connected users count
    getConnectedUsersCount(): number {
        return this.connections.size;
    }

    // Get all connected user IDs
    getConnectedUserIds(): string[] {
        return Array.from(this.connections.keys());
    }

    // Disconnect a user by server request
    disconnectUser(userId: string): void {
        const ws = this.connections.get(userId);
        if (ws) {
            ws.close(1000, 'Disconnected by server');
            this.connections.delete(userId);
            logger.websocket(`User ${userId} disconnected by server`);
        }
    }
}

export const webSocketManager = new WebSocketManager();
