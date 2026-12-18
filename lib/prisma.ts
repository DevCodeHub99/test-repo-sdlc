import type { ApiKeyRecord, ApiKeyStore, AuditLogEntry } from '@custom-auth/core';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as typeof globalThis & {
  __prismaClient?: PrismaClient;
};

/**
 * Lazily instantiates and caches PrismaClient so `next build` succeeds without a live DB.
 */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.__prismaClient) {
    globalForPrisma.__prismaClient = new PrismaClient();
  }
  return globalForPrisma.__prismaClient;
}

export class PrismaApiKeyStore implements ApiKeyStore {
  constructor(private readonly prisma: PrismaClient) {}

  async createKey(input: Omit<ApiKeyRecord, 'id' | 'createdAt'>): Promise<ApiKeyRecord> {
    const created = await this.prisma.apiKey.create({
      data: {
        userId: input.userId,
        name: input.name,
        prefix: input.prefix,
        keyHash: input.keyHash,
        scopes: input.scopes,
        expiresAt: input.expiresAt ?? null,
        lastUsedAt: input.lastUsedAt ?? null,
      },
    });
    return {
      id: created.id,
      userId: created.userId,
      name: created.name,
      prefix: created.prefix,
      keyHash: created.keyHash,
      scopes: created.scopes,
      createdAt: created.createdAt,
      ...(created.expiresAt ? { expiresAt: created.expiresAt } : {}),
      ...(created.lastUsedAt ? { lastUsedAt: created.lastUsedAt } : {}),
    };
  }

  async listKeysByUserId(userId: string): Promise<ApiKeyRecord[]> {
    const rows = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      prefix: row.prefix,
      keyHash: row.keyHash,
      scopes: row.scopes,
      createdAt: row.createdAt,
      ...(row.expiresAt ? { expiresAt: row.expiresAt } : {}),
      ...(row.lastUsedAt ? { lastUsedAt: row.lastUsedAt } : {}),
    }));
  }

  async findKeyByHash(keyHash: string): Promise<ApiKeyRecord | null> {
    const row = await this.prisma.apiKey.findUnique({ where: { keyHash } });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      prefix: row.prefix,
      keyHash: row.keyHash,
      scopes: row.scopes,
      createdAt: row.createdAt,
      ...(row.expiresAt ? { expiresAt: row.expiresAt } : {}),
      ...(row.lastUsedAt ? { lastUsedAt: row.lastUsedAt } : {}),
    };
  }

  async deleteKey(id: string, userId: string): Promise<boolean> {
    const result = await this.prisma.apiKey.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }

  async deleteKeysByUserId(userId: string): Promise<number> {
    const result = await this.prisma.apiKey.deleteMany({
      where: { userId },
    });
    return result.count;
  }

  async touchLastUsed(id: string, at: Date): Promise<void> {
    await this.prisma.apiKey.updateMany({
      where: { id },
      data: { lastUsedAt: at },
    });
  }
}

function maskEmailAddress(email: string): string {
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx + 1);
  const visible = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${visible}***@${domain}`;
}

function redactEmailsInMessage(message: string): string {
  return message.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[redacted-email]');
}

export function maskAuditPii(entry: AuditLogEntry): AuditLogEntry {
  return {
    ...entry,
    ...(entry.email ? { email: maskEmailAddress(entry.email) } : {}),
    ...(entry.errorMessage ? { errorMessage: redactEmailsInMessage(entry.errorMessage) } : {}),
  };
}

export function createPrismaAuditWriter(prisma: PrismaClient): (entry: AuditLogEntry) => Promise<void> {
  return async (entry: AuditLogEntry) => {
    const masked = maskAuditPii(entry);
    try {
      await prisma.auditLog.create({
        data: {
          outcome: masked.outcome,
          event: masked.event,
          userId: masked.userId ?? null,
          email: masked.email ?? null,
          errorName: masked.errorName ?? null,
          errorMessage: masked.errorMessage ?? null,
          createdAt: new Date(masked.timestamp),
        },
      });
    } catch (err) {
      console.error('[custom-auth:audit] Failed to persist audit log entry:', err);
    }
  };
}
