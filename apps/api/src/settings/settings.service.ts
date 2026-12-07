import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { todayInTimezone } from '../common/dates/institute-dates';
import { SETTING_DEFINITIONS, SettingKey, isSettingKey } from './settings.definitions';

export interface SettingView {
  key: SettingKey;
  label: string;
  description: string;
  value: string;
  isDefault: boolean;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedAt: Date | null;
}

/** Settings every signed-in user may read: the app shows dates in the timezone and the name */
export const PUBLIC_SETTING_KEYS: readonly SettingKey[] = ['timezone', 'instituteName'];

/**
 * Institute settings (R6). Values live in the institute_settings table; a key with no row
 * uses its default. The timezone is cached briefly because attendance code reads it often.
 */
@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);
  private timezoneCache: { value: string; expires: number } | null = null;
  /** values() is read on most attendance requests; keep it briefly (cleared when a setting changes) */
  private valuesCache: { value: Record<SettingKey, string>; expires: number } | null = null;
  private static readonly VALUES_CACHE_MS = 30_000;
  private static readonly CACHE_MS = 60_000;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * All settings with who changed them (administrators), or with publicOnly just the public
   * ones, without who changed them (everyone else).
   */
  async findAll(options: { publicOnly?: boolean } = {}): Promise<SettingView[]> {
    const keys = options.publicOnly
      ? [...PUBLIC_SETTING_KEYS]
      : (Object.keys(SETTING_DEFINITIONS) as SettingKey[]);
    const rows = await this.prisma.instituteSetting.findMany(
      options.publicOnly ? { where: { key: { in: keys } } } : undefined
    );
    const byKey = new Map(rows.map((r) => [r.key, r]));
    const updaterIds = options.publicOnly
      ? []
      : [...new Set(rows.map((r) => r.updatedBy).filter((id): id is string => !!id))];
    const names = await this.userNames(updaterIds);

    return keys.map((key) => {
      const def = SETTING_DEFINITIONS[key];
      const row = byKey.get(key);
      return {
        key,
        label: def.label,
        description: def.description,
        value: row?.value ?? def.defaultValue,
        isDefault: !row || row.value === def.defaultValue,
        updatedBy: options.publicOnly ? null : (row?.updatedBy ?? null),
        updatedByName: row?.updatedBy ? (names.get(row.updatedBy) ?? null) : null,
        updatedAt: !options.publicOnly && row?.updatedBy ? row.updatedAt : null,
      };
    });
  }

  async get(key: SettingKey): Promise<string> {
    const row = await this.prisma.instituteSetting.findUnique({ where: { key } });
    return row?.value ?? SETTING_DEFINITIONS[key].defaultValue;
  }

  /** Every setting's current value (defaults filled in), in one query. */
  async values(): Promise<Record<SettingKey, string>> {
    const now = Date.now();
    if (this.valuesCache && this.valuesCache.expires > now) return { ...this.valuesCache.value };
    const rows = await this.prisma.instituteSetting.findMany();
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    const value = Object.fromEntries(
      (Object.keys(SETTING_DEFINITIONS) as SettingKey[]).map((key) => [
        key,
        byKey.get(key) ?? SETTING_DEFINITIONS[key].defaultValue,
      ])
    ) as Record<SettingKey, string>;
    this.valuesCache = { value, expires: now + SettingsService.VALUES_CACHE_MS };
    return { ...value };
  }

  /** Validates against the setting's rules and records who changed it (R6.2, R6.3). */
  async update(key: string, rawValue: string, userId: string): Promise<SettingView> {
    if (!isSettingKey(key)) {
      throw new BadRequestException(`Unknown setting "${key}"`);
    }
    const value = typeof rawValue === 'string' ? rawValue.trim() : '';
    const error = SETTING_DEFINITIONS[key].validate(value);
    if (error) throw new BadRequestException(error);

    await this.prisma.instituteSetting.upsert({
      where: { key },
      create: { key, value, updatedBy: userId },
      update: { value, updatedBy: userId },
    });
    if (key === 'timezone') this.timezoneCache = null;
    this.valuesCache = null;
    this.logger.log(`Setting ${key} changed by ${userId}`);

    return (await this.findAll()).find((s) => s.key === key)!;
  }

  /** Institute timezone, falling back to the default if the table can't be read (R6.1). */
  async getTimezone(): Promise<string> {
    const now = Date.now();
    if (this.timezoneCache && this.timezoneCache.expires > now) return this.timezoneCache.value;
    let value: string = SETTING_DEFINITIONS.timezone.defaultValue;
    try {
      value = await this.get('timezone');
    } catch (err) {
      this.logger.warn(
        `Could not read timezone setting, using ${value}: ${(err as Error).message}`
      );
    }
    this.timezoneCache = { value, expires: now + SettingsService.CACHE_MS };
    return value;
  }

  /** Today's date (YYYY-MM-DD) in the institute timezone (R6.6). */
  async today(now: Date = new Date()): Promise<string> {
    return todayInTimezone(await this.getTimezone(), now);
  }

  private async userNames(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        email: true,
        staffProfile: { select: { firstName: true, lastName: true } },
      },
    });
    return new Map(
      users.map((u) => [
        u.id,
        u.staffProfile ? `${u.staffProfile.firstName} ${u.staffProfile.lastName}` : u.email,
      ])
    );
  }
}
